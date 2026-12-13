# Apple on-device Coach prototype

The iOS-only local Expo module at `modules/apple-coach` uses Apple's `SystemLanguageModel.default` for text coaching. It does not call a remote API, use API keys, select Private Cloud Compute, analyze media, or change a player's plan. The authored offline guide remains available separately. This is a prototype, not a validated coaching or medical service.

## Requirements and availability

Use a native development build compiled with Xcode 26 or newer. Expo Go, web and Android do not contain this local bridge. The app can still target iOS 16.4; Foundation Models calls require iOS 26 or newer and are guarded at runtime. A physical device must support Apple Intelligence, with Apple Intelligence enabled and its model ready in a supported language/region. Do not infer readiness from OS version alone.

`getAvailabilityAsync()` returns `{status, reason}` with `available`, `unsupported`, `disabled`, `notReady`, or `unavailable`. It checks actual system availability without changing settings or starting a model download. Recheck after returning from Settings. A Mac availability probe does not establish readiness or performance on an iPhone or Simulator.

Expo discovers local modules in `./modules` by default. No app dependency or Expo SDK upgrade is required by this module. Build again after adding native code; a Metro reload cannot install a missing bridge. The pod weak-links FoundationModels and only registers on iOS.

## Bridge contract and isolation

Native name: `BreakawayAppleCoach`.

- `getAvailabilityAsync(): Promise<{status: string; reason: string}>`
- `generateAsync({requestId, instructions, prompt}): Promise<{text: string}>`
- `cancel(requestId): Promise<void>`

Request IDs must be unique, nonempty, at most 96 UTF-8 bytes and contain only letters, numbers, hyphens or underscores. `instructions` is the historical interface name for **untrusted app context**, limited to 3,600 UTF-8 bytes. It is serialized as JSON prompt data, beneath fixed native coaching instructions. The question is limited to 1,800 UTF-8 bytes and must be nonempty. Both reject embedded NUL characters.

Each request creates a new `LanguageModelSession`. There is no retained model conversation, global history, persistence or tool access. The app must supply only the current player's bounded context. One request may run per module instance. A matching request ID cancels that request; a different ID cannot cancel it. A bounded list also remembers early cancellations. Destroying the module cancels active inference. After cancellation, an OS reply is discarded and the slot stays busy until inference settles. A 45-second timer requests cancellation; this is not a guarantee of immediate OS inference termination.

Output is capped at 320 generated tokens and checked for empty/oversized results. The fixed policy requests concise replies; it does not guarantee word count, accuracy, catalog fidelity or language compliance. The 26.x model has a 4,096-token context window. Byte limits constrain payload size but cannot guarantee token count for every input; context overflow gets a safe error.

Errors use stable `ERR_APPLE_COACH_` codes: `INPUT`, `BUSY`, `UNAVAILABLE`, `CANCELLED`, `OUTPUT`, `REFUSED`, `CONTEXT`, `LANGUAGE`, `GENERATION`, and `SAFETY`. Raw system diagnostics and supplied player context are not returned or logged by the module. There is no automatic remote fallback.

## Safety boundary and observed limitations

An initial local synthetic evaluation found a serious failure: despite fixed safety instructions, the model proposed a drill for a painful swollen knee. Prompt instructions alone are insufficient. The app routes health/nutrition requests to authored safety guidance before invoking the bridge. The native engine independently rejects recognized injury, pain and diet questions with `ERR_APPLE_COACH_SAFETY`; it does not generate a model reply for those matches. The caller must attribute that authored answer accurately. These conservative keyword checks are incomplete and can produce false positives. They are not a medical classifier or proof of model safety.

Initial synthetic outputs also showed weak catalog/useful-cue fidelity, rest-day wording and Spanish usefulness. Treat generated coaching as fallible and keep the feature explicitly opt-in. See the dated evaluation artifacts under `work/apple-coach-evaluation-dec12` for recorded outputs, criteria, source attribution and final assessment. Do not infer quality from successful inference alone.

## Reproducible local checks

Use a per-command `DEVELOPER_DIR` if the machine's active Xcode selection points to Command Line Tools. Do not change the system Xcode selection for this prototype.

```sh
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcrun --sdk macosx swift tools/apple_coach/availability.swift

DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcrun --sdk macosx swiftc -parse-as-library modules/apple-coach/ios/AppleCoachEngine.swift tools/apple_coach/engine_checks.swift -o /tmp/breakaway-apple-coach-checks
/tmp/breakaway-apple-coach-checks

node node_modules/expo-modules-autolinking/bin/expo-modules-autolinking.js resolve --platform apple --json
```

The availability probe returned `available` on the development Mac on December 12, 2026. Deterministic native checks verify UTF-8 bounds, empty input, selected safety phrases and cancellation before generation, without running inference. The engine was typechecked against installed macOS 26.5, iPhoneOS 26.5 and iPhoneSimulator 26.5 SDKs with an iOS 16.4 deployment target for the latter two. Expo autolinking resolves the module pod and generates its provider registration. These checks are distinct from compiling/running the full Expo bridge on an iPhone.

`evaluate.swift` runs up to 12 synthetic cases from a JSON fixture with `id`, `context` and `prompt` fields, saving each result incrementally. `single_request.swift` reads one JSON bridge request from stdin and emits a JSON response or stable error. Both compile alongside the same native engine, so evaluation uses its actual policy and limits. Keep fixtures synthetic and do not put private player data in reports.

## Native bridge build verification — December 12, 2026

The exact local native module compiled and linked successfully in an isolated minimal Expo shell using installed Expo 58.0.25, ExpoModulesCore 58.1.0, React Native 0.88.1 and Xcode 26.6 / iPhoneSimulator 26.5 SDK. This was a **minimal native bridge build**, not a build or runtime test of the complete Breakaway app. The shell used bundle ID `com.breakaway.applecoachprototype`; it was not installed or launched. No physical iPhone or native bridge runtime invocation was tested.

The shell was generated from the installed Expo template. Its dependencies were copied to a disposable directory before running CocoaPods, so native scripts did not write to the owner's dependency tree. Official React Native build artifacts were downloaded/cached as needed. No project package/lock change, signing, cloud build, submission, system Xcode selection change, owner app replacement or AppData mutation was involved.

Actual local artifacts:

- Workspace: `/tmp/breakaway-apple-coach-native-dec12/ios/AppleCoachPrototype.xcworkspace`
- CocoaPods log: `/tmp/breakaway-apple-coach-pod-install.log`
- Full Xcode build log, ending `** BUILD SUCCEEDED **` with exit code 0: `/tmp/breakaway-apple-coach-xcodebuild.log`
- Unsigned shell app: `/tmp/breakaway-apple-coach-native-derived-dec12/Build/Products/Debug-iphonesimulator/AppleCoachPrototype.app`
- Actual native library: `/tmp/breakaway-apple-coach-native-derived-dec12/Build/Products/Debug-iphonesimulator/BreakawayAppleCoach/libBreakawayAppleCoach.a`

Both the library and shell contain `arm64` and `x86_64` Simulator slices. Expo's generated provider references `BreakawayAppleCoachModule.self`. The linked shell weak-loads `FoundationModels.framework` as intended. These temporary paths may be cleared by the OS.

The owner and isolated copies matched SHA-1 hashes at final build: `AppleCoachEngine.swift` = `5559b5ede66c10a550a3de78390f7a38edca312a`; `BreakawayAppleCoachModule.swift` = `4a5bb371fbc03955f961cc00e3b28bdd3b474816`. The final native safety boundary corrects the `aching`/`coaching` substring false positive using Latin word-start/stem matching. Added deterministic checks cover ordinary coaching/teacher/newcomer phrasing, aching knee, coaching with knee pain, headache and weight-loss phrases. No additional model evaluation was run for this boundary-only fix.

The unsigned build command was run from the isolated `ios` directory:

```sh
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer \
PATH=/Applications/ChatGPT.app/Contents/Resources:/usr/bin:/bin:/usr/sbin:/sbin \
xcodebuild -workspace AppleCoachPrototype.xcworkspace \
  -scheme AppleCoachPrototype -configuration Debug -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath /tmp/breakaway-apple-coach-native-derived-dec12 \
  CODE_SIGNING_ALLOWED=NO build
```

## Official references

- [Apple SystemLanguageModel: on-device model and availability](https://developer.apple.com/documentation/foundationmodels/systemlanguagemodel)
- [Apple GenerationOptions and context limits](https://developer.apple.com/documentation/foundationmodels/generationoptions)
- [Apple LanguageModelSession](https://developer.apple.com/documentation/foundationmodels/languagemodelsession)
- [Expo local native modules](https://docs.expo.dev/workflow/customizing/)
- [Expo module autolinking and default modules directory](https://docs.expo.dev/modules/autolinking/)
- [Expo module configuration](https://docs.expo.dev/modules/module-config/)

Apple's current documentation also covers newer OS APIs and cloud models. This implementation deliberately uses the iOS 26 text API and `SystemLanguageModel.default` only.
