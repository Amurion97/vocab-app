import type { Admin } from "kafkajs"
import { kafka } from "./client"
import { TOPICS_CONFIG } from "./topics"

export type KafkaAdminClient = Pick<
  Admin,
  "connect" | "describeCluster" | "listTopics" | "createTopics" | "disconnect"
>

export type InitKafkaTopicsDeps = {
  admin?: KafkaAdminClient
}

export async function initKafkaTopics(deps?: InitKafkaTopicsDeps) {
  const admin = deps?.admin ?? kafka.admin()
  try {
    console.log("[Kafka Admin] Connecting to Kafka broker...")
    await admin.connect()
    console.log("[Kafka Admin] Connected successfully.")

    const cluster = await admin.describeCluster()
    console.log(`[Kafka Admin] Cluster ID: ${cluster.clusterId}`)
    console.log(
      `[Kafka Admin] Brokers (${cluster.brokers.length}):`,
      cluster.brokers
        .map((b) => `${b.host}:${b.port} (nodeId: ${b.nodeId})`)
        .join(", ")
    )

    const existingTopics = await admin.listTopics()
    console.log("[Kafka Admin] Existing topics in cluster:", existingTopics)

    const topicsToCreate = TOPICS_CONFIG.filter(
      (cfg) => !existingTopics.includes(cfg.topic)
    )

    if (topicsToCreate.length === 0) {
      console.log("[Kafka Admin] All canonical topics already exist.")
    } else {
      console.log(
        "[Kafka Admin] Topics to create:",
        topicsToCreate.map((t) => t.topic).join(", ")
      )
      await admin.createTopics({
        topics: topicsToCreate.map((cfg) => ({
          topic: cfg.topic,
          numPartitions: cfg.numPartitions,
          replicationFactor: cfg.replicationFactor,
        })),
        waitForLeaders: true,
      })
      console.log("[Kafka Admin] Topics created successfully.")
    }

    const currentTopics = await admin.listTopics()
    console.log("[Kafka Admin] Updated cluster topics:", currentTopics)
  } catch (error) {
    console.error("[Kafka Admin] Failed to initialize Kafka topics:", error)
    process.exitCode = 1
    throw error
  } finally {
    await admin.disconnect()
    console.log("[Kafka Admin] Disconnected from broker.")
  }
}

const isMainModule =
  Boolean((import.meta as { main?: boolean }).main) ||
  Boolean(process.argv[1]?.endsWith("admin.ts"))

if (isMainModule) {
  initKafkaTopics().catch(() => {
    process.exit(1)
  })
}
