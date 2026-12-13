import Foundation

private struct Request: Decodable {
  let requestId: String
  let instructions: String
  let prompt: String
}

// A process-isolated evaluation adapter for synthetic requestAppleCoach tests.
// Reads one JSON request from stdin, emits only its response or stable error.
@main struct AppleCoachSingleRequest {
  static func main() async throws {
    let input = FileHandle.standardInput.readDataToEndOfFile()
    guard input.count <= 16_000 else { throw AppleCoachFailure(code: "INPUT", message: "Input too large") }
    let request = try JSONDecoder().decode(Request.self, from: input)
    var result: [String: String]
    do {
      let text = try await AppleCoachEngine().generate(requestID: request.requestId, instructions: request.instructions, prompt: request.prompt)
      result = ["status": "success", "text": text]
    } catch let error as AppleCoachFailure {
      result = ["status": "error", "errorCode": error.code, "reason": error.message]
    }
    let data = try JSONSerialization.data(withJSONObject: result, options: [.sortedKeys])
    FileHandle.standardOutput.write(data)
    print("")
  }
}
