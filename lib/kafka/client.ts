import { Kafka } from "kafkajs"

const globalForKafka = globalThis as unknown as { kafka?: Kafka }

const brokers = (process.env.KAFKA_BROKERS ?? "localhost:9092")
  .split(",")
  .map((b) => b.trim())
  .filter(Boolean)

const clientId = process.env.KAFKA_CLIENT_ID ?? "vocab-app"

export const kafka =
  globalForKafka.kafka ??
  new Kafka({
    clientId,
    brokers,
  })

if (process.env.NODE_ENV !== "production") {
  globalForKafka.kafka = kafka
}

type Disconnectable = {
  disconnect: () => Promise<void>
}

const activeConnections = new Set<Disconnectable>()

export function registerKafkaDisconnect(target: Disconnectable) {
  activeConnections.add(target)
}

export function unregisterKafkaDisconnect(target: Disconnectable) {
  activeConnections.delete(target)
}

let shutdownHookRegistered = false

function registerShutdownHooks() {
  if (shutdownHookRegistered) return
  shutdownHookRegistered = true

  const handleShutdown = async () => {
    const targets = Array.from(activeConnections)
    if (targets.length === 0) return

    await Promise.allSettled(
      targets.map((target) => target.disconnect().catch(() => {}))
    )
    activeConnections.clear()
  }

  process.once("SIGINT", async () => {
    await handleShutdown()
    process.exit(0)
  })

  process.once("SIGTERM", async () => {
    await handleShutdown()
    process.exit(0)
  })
}

registerShutdownHooks()
