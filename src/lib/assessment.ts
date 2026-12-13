import type { AssessmentAttempt } from '../types'

/** Human-readable explanation of the server-computed attempt status. */
export function getAttemptStatusMessage(attempt: AssessmentAttempt): string {
  return attempt.status === 'valid'
    ? 'This attempt meets the 80% completion requirement and is eligible for learning-priority ranking.'
    : 'This attempt is saved as incomplete. It is not eligible for official learning-priority ranking.'
}
