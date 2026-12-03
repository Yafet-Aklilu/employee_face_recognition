import * as faceapi from '@vladmandic/face-api'

export type LabeledDistance = {
  label: string
  distance: number
}

/** Closest descriptor distance per labeled person, sorted ascending. */
export function rankedLabelDistances(
  labeledDescriptors: faceapi.LabeledFaceDescriptors[],
  descriptor: Float32Array,
): LabeledDistance[] {
  return labeledDescriptors
    .map((labeled) => {
      const distance = Math.min(
        ...labeled.descriptors.map((sample) =>
          faceapi.euclideanDistance(descriptor, sample),
        ),
      )
      return { label: labeled.label, distance }
    })
    .sort((a, b) => a.distance - b.distance)
}

export function findBestAndDifferentRunnerUp(
  labeledDescriptors: faceapi.LabeledFaceDescriptors[],
  descriptor: Float32Array,
): {
  best: LabeledDistance | null
  runnerUp: LabeledDistance | null
} {
  const ranked = rankedLabelDistances(labeledDescriptors, descriptor)
  const best = ranked[0] ?? null
  const runnerUp =
    best === null
      ? null
      : (ranked.find((entry) => entry.label !== best.label) ?? null)
  return { best, runnerUp }
}
