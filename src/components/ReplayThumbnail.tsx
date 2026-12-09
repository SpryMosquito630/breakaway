import { useEffect, useState } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { Film } from "lucide-react-native";
import { useTheme } from "./ui";
import { replayThumbnails, type ReplayThumbnailSource } from "../replays/thumbnails";

export function ReplayThumbnail({ id }: { id: string }) {
  const { C } = useTheme();
  const [source, setSource] = useState<ReplayThumbnailSource | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    void replayThumbnails.get(id, abort.signal).then((value) => {
      if (!abort.signal.aborted) setSource(value);
    });
    return () => abort.abort();
  }, [id]);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 88,
        height: 76,
        borderRadius: 10,
        overflow: "hidden",
        backgroundColor: C.bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {source ? (
        <Image
          source={source}
          contentFit="cover"
          cachePolicy="none"
          style={{ width: "100%", height: "100%" }}
          onError={() => setSource(null)}
        />
      ) : (
        <Film size={24} strokeWidth={1.5} color={C.muted} />
      )}
    </View>
  );
}
