import Foundation

@main struct AppleCoachEngineChecks {
  static func main() async throws {
    for prompt in ["My knee is painful and swollen", "My ankle hurts", "Me duele la rodilla y tengo dolor", "I want to lose weight", "My chest is sore", "受伤后怎么训练", "My aching knee", "Can I get coaching with knee pain?", "I have a headache", "I want a weight-loss diet"] {
      precondition(AppleCoachEngine.needsAuthoredSafetyReply(prompt), "Safety boundary missing: \(prompt)")
    }
    for prompt in ["My left foot feels awkward", "What drill is next?", "How do I control the ball?", "Can you give me coaching tips for first touch?", "My teacher suggested close control", "I am a newcomer to football"] {
      precondition(!AppleCoachEngine.needsAuthoredSafetyReply(prompt), "Ordinary coaching blocked: \(prompt)")
    }
    for input in [(String(repeating: "界", count: 1_201), "Hello"), ("", String(repeating: "a", count: 1_801)), ("", "  ")] {
      do {
        try AppleCoachEngine.validate(requestID: "check", instructions: input.0, prompt: input.1)
        preconditionFailure("Invalid request was accepted")
      } catch let error as AppleCoachFailure { precondition(error.code == "ERR_APPLE_COACH_INPUT") }
    }
    let engine = AppleCoachEngine()
    // Early cancel must not accidentally start an on-device inference.
    await engine.cancel(requestID: "early-cancel")
    do {
      _ = try await engine.generate(requestID: "early-cancel", instructions: "", prompt: "What drill is next?")
      preconditionFailure("Early cancellation was ignored")
    } catch let error as AppleCoachFailure { precondition(error.code == "ERR_APPLE_COACH_CANCELLED") }
    do {
      _ = try await engine.generate(requestID: "medical", instructions: "", prompt: "My knee is painful and swollen")
      preconditionFailure("Medical request reached generation")
    } catch let error as AppleCoachFailure { precondition(error.code == "ERR_APPLE_COACH_SAFETY") }
    await engine.cancelAll()
    do {
      _ = try await engine.generate(requestID: "after-destroy", instructions: "", prompt: "What drill is next?")
      preconditionFailure("Destroyed bridge started generation")
    } catch let error as AppleCoachFailure { precondition(error.code == "ERR_APPLE_COACH_CANCELLED") }
    print("Passed native safety routing, UTF-8 budgets, empty input and early-cancellation checks; no generation used.")
  }
}
