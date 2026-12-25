import { EventEmitter } from 'node:events';

/**
 * Lightweight in-process domain event bus for decoupling future modules
 * (notifications, workflow automation, escalations).
 * Note: Not durable storage; emit only after database persistence succeeds.
 */
class DomainEventBus extends EventEmitter {}

export const domainEvents = new DomainEventBus();
domainEvents.setMaxListeners(25);
