import { PubSub } from 'graphql-subscriptions'

export const pubsub = new PubSub()

export const EVENTS = {
  RESERVATION_CREATED: 'RESERVATION_CREATED',
  RESERVATION_UPDATED: 'RESERVATION_UPDATED',
  RESERVATION_CANCELED: 'RESERVATION_CANCELED',
} as const
