import { util } from '@aws-appsync/utils'

const DEFAULT_LIMIT = 10
const MAX_LIMIT = 20

/** Published posts, newest first, via the byStatus GSI on the Post table. */
export function request(ctx) {
  const requested = ctx.args.limit ?? DEFAULT_LIMIT
  const limit = Math.max(1, Math.min(requested, MAX_LIMIT))
  return {
    operation: 'Query',
    index: 'byStatus',
    query: {
      expression: '#status = :published',
      expressionNames: { '#status': 'status' },
      expressionValues: util.dynamodb.toMapValues({ ':published': 'published' }),
    },
    scanIndexForward: false,
    limit,
    nextToken: ctx.args.nextToken,
  }
}

export function response(ctx) {
  if (ctx.error) {
    util.error(ctx.error.message, ctx.error.type)
  }
  return {
    items: ctx.result.items,
    nextToken: ctx.result.nextToken ?? null,
  }
}
