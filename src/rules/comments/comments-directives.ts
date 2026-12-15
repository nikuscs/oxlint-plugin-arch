import { defineRule } from '@oxlint/plugins'
import { optionsFirst } from '../../utils/options.utils.ts'
import type { CommentsDirectivesOptions } from '../../types/comments.types.ts'

const directive = /^\s*(?:oxlint|eslint)-disable(?:-next-line|-line)?\b(.*)$/s

export const commentsDirectives = defineRule({
  meta: {
    type: 'problem',
    schema: [
      {
        type: 'object',
        additionalProperties: false,
        properties: {
          deny: { type: 'array', items: { type: 'string', minLength: 1 } },
          message: { type: 'string' },
        },
      },
    ],
    messages: {
      directive: 'Lint disables must name specific rules and explain why after --.',
      denied: "'{{rule}}' cannot be disabled in a comment.{{message}}",
    },
  },
  createOnce(context) {
    return {
      Program() {
        const { deny = [], message } = optionsFirst<CommentsDirectivesOptions>(context, {})

        for (const comment of context.sourceCode.getAllComments()) {
          const match = directive.exec(comment.value)

          if (!match) {
            continue
          }

          const [rules, ...reason] = match[1].split('--')
          const named = rules.split(',').map((rule) => rule.trim()).filter(Boolean)

          for (const rule of named.filter((name) => deny.includes(name))) {
            context.report({
              loc: comment.loc,
              messageId: 'denied',
              data: { rule, message: message ? ` ${message}` : '' },
            })
          }

          if (rules.trim() && reason.join('--').trim()) {
            continue
          }

          context.report({ loc: comment.loc, messageId: 'directive' })
        }
      },
    }
  },
})
