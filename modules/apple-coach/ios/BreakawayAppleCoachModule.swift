import ExpoModulesCore

struct AppleCoachRequest: Record {
  @Field var requestId: String = ""
  @Field var instructions: String = ""
  @Field var prompt: String = ""
}

public final class BreakawayAppleCoachModule: Module {
  private let engine = AppleCoachEngine()

  public func definition() -> ModuleDefinition {
    Name("BreakawayAppleCoach")

    AsyncFunction("getAvailabilityAsync") { () -> [String: String] in
      let result = AppleCoachEngine.availability()
      return ["status": result.status, "reason": result.reason]
    }

    AsyncFunction("generateAsync") { (request: AppleCoachRequest, promise: Promise) in
      let engine = self.engine
      Task {
        do {
          let text = try await engine.generate(requestID: request.requestId, instructions: request.instructions, prompt: request.prompt)
          promise.resolve(["text": text])
        } catch let error as AppleCoachFailure {
          promise.reject(error.code, error.message)
        } catch {
          promise.reject("ERR_APPLE_COACH_GENERATION", "The local Coach could not finish its reply.")
        }
      }
    }

    AsyncFunction("cancel") { (requestID: String) async in
      await self.engine.cancel(requestID: requestID)
    }

    OnDestroy {
      let engine = self.engine
      Task { await engine.cancelAll() }
    }
  }
}
