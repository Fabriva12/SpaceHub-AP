import { withFilter } from 'graphql-subscriptions'
import { pubsub, EVENTS } from './pubsub'

export const subscriptionResolvers: Record<string, { subscribe: any; resolve?: any }> = {
  reservationCreated: {
    subscribe: withFilter(
      () => pubsub.asyncIterator([EVENTS.RESERVATION_CREATED]),
      (payload: any, variables: any) => {
        if (!variables.userId) return true
        return payload.reservationCreated.userId === parseInt(variables.userId)
      }
    ),
  },
  reservationUpdated: {
    subscribe: () => pubsub.asyncIterator([EVENTS.RESERVATION_UPDATED]),
  },
  reservationCanceled: {
    subscribe: () => pubsub.asyncIterator([EVENTS.RESERVATION_CANCELED]),
  },
}
