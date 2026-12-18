export const TOPIC_REVIEW_ATTEMPTS = "vocab.review-attempts.v1" as const

export interface TopicConfig {
  topic: string
  numPartitions: number
  replicationFactor: number
}

export const TOPICS_CONFIG: TopicConfig[] = [
  {
    topic: TOPIC_REVIEW_ATTEMPTS,
    numPartitions: 1,
    replicationFactor: 1,
  },
]
