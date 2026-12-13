import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Text, View } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { IconButton, useTheme } from "../components/ui";
import { useLocale } from "../i18n/LocaleProvider";
import { PracticePreviewProvider } from "../state/AppState";
import { Practice, Recap } from "./Practice";

const Stack = createNativeStackNavigator();

/** Real practice screens inside their own navigation and memory-only training state. */
export function DevDrillPreview({ navigation }: { navigation: any }) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  if (!__DEV__) return null;
  return (
    <PracticePreviewProvider>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
          <Text style={s.small}>
            {locale === "es"
              ? "Vista previa · No se guarda ni otorga XP"
              : "Preview · Nothing saved · No XP"}
          </Text>
        </View>
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: C.bg },
            headerTintColor: C.ink,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: C.bg },
            headerLeft: () => (
              <IconButton
                label={locale === "es" ? "Salir de la vista previa" : "Exit preview"}
                icon={ArrowLeft}
                onPress={() => navigation.goBack()}
              />
            ),
          }}
        >
          <Stack.Screen name="Practice" component={Practice} />
          <Stack.Screen
            name="Recap"
            options={{ title: locale === "es" ? "Resumen de prueba" : "Preview recap" }}
          >
            {(props) => (
              <Recap
                {...props}
                navigation={{ ...props.navigation, popToTop: () => navigation.goBack() }}
              />
            )}
          </Stack.Screen>
        </Stack.Navigator>
      </View>
    </PracticePreviewProvider>
  );
}
