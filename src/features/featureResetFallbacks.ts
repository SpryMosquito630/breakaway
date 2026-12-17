type Reset = () => Promise<void>;

/** Include stores from earlier sessions even when their developer screens stay unloaded. */
export function featureResetFallbacks(
  storage: { removeItem(key: string): Promise<void> },
  clearPhotos: Reset,
  clearProfilePhoto: Reset = async () => {},
): ReadonlyMap<string, Reset> {
  const keys = [
    "breakaway-athlete-v1",
    "breakaway-coach-v1",
    "breakaway-coach-feedback-v1",
    "breakaway-progression-v1",
    "breakaway-achievements-v1",
    "breakaway-achievement-tracks-v1",
    "breakaway-practice-social-v1",
    "breakaway-practice-league-v1",
    "breakaway-training-streak-v1",
    "breakaway-local-diagnostics-v1",
    "breakaway-language-v1",
    "breakaway-coach-openai-permission-v1",
    "breakaway-player-avatar-v1",
    "breakaway-opponent-follows-v1",
  ];
  return new Map([
    ...keys.map((key): [string, Reset] => [key, () => storage.removeItem(key)]),
    ["athlete-media", clearPhotos],
    ["profile-photo-media", clearProfilePhoto],
  ]);
}
