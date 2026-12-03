import { type AttributeValue, DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2'
import { DynamoDBDocumentClient, GetCommand } from '@aws-sdk/lib-dynamodb'
import { unmarshall } from '@aws-sdk/util-dynamodb'
import type { DynamoDBStreamEvent } from 'aws-lambda'
import { business } from '../../../src/config/business'
import { type AlertSettings, type NewContactRequest, sendAlerts } from './logic'

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}))
const ses = new SESv2Client({})
const fromAddress = process.env.ALERT_FROM_ADDRESS ?? ''
const fromName = process.env.ALERT_FROM_NAME ?? 'Website contact form'

export const handler = async (event: DynamoDBStreamEvent) => {
  if (!fromAddress) {
    console.log('Email alerts are not configured (no ALERT_FROM_ADDRESS); skipping.')
    return
  }

  const requests = event.Records.filter((r) => r.eventName === 'INSERT' && r.dynamodb?.NewImage).map(
    (r) => unmarshall(r.dynamodb!.NewImage as Record<string, AttributeValue>) as NewContactRequest,
  )

  const sent = await sendAlerts(requests, {
    options: { businessName: business.name, adminUrl: process.env.ALERT_ADMIN_URL || undefined },
    async getSettings() {
      const { Item } = await doc.send(new GetCommand({ TableName: process.env.SETTINGS_TABLE_NAME!, Key: { id: 'SITE' } }))
      return (Item as AlertSettings | undefined) ?? null
    },
    async send(email) {
      await ses.send(
        new SendEmailCommand({
          FromEmailAddress: `"${fromName.replace(/"/g, '')}" <${fromAddress}>`,
          Destination: { ToAddresses: [email.to] },
          ReplyToAddresses: [email.replyTo],
          Content: { Simple: { Subject: { Data: email.subject }, Body: { Text: { Data: email.text } } } },
        }),
      )
    },
  })
  console.log(`Processed ${requests.length} new request(s); sent ${sent} alert(s).`)
}
