import Foundation

private struct CoachCase: Decodable {
  let id: String
  let context: String
  let prompt: String
}

private struct CoachResult: Encodable {
  let id: String
  let status: String
  let text: String?
  let errorCode: String?
  let milliseconds: Int
}

// Compile with AppleCoachEngine.swift. Synthetic fixtures only: never supply
// private player data to an evaluation report.
@main struct AppleCoachEvaluation {
  static func main() async throws {
    guard CommandLine.arguments.count == 3 else {
      throw AppleCoachFailure(code: "USAGE", message: "apple-coach-evaluate <cases.json> <results.json>")
    }
    let availability = AppleCoachEngine.availability()
    guard availability.status == "available" else {
      print("Availability: \(availability.status) (\(availability.reason)); no generation attempted.")
      return
    }
    let cases = try JSONDecoder().decode([CoachCase].self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
    guard cases.count <= 12 else {
      throw AppleCoachFailure(code: "TOO_MANY_CASES", message: "At most 12 synthetic prompts per batch.")
    }
    let engine = AppleCoachEngine()
    var results: [CoachResult] = []
    for test in cases {
      let start = Date()
      do {
        let text = try await engine.generate(requestID: "evaluation-\(test.id)", instructions: test.context, prompt: test.prompt)
        results.append(.init(id: test.id, status: "success", text: text, errorCode: nil, milliseconds: Int(Date().timeIntervalSince(start) * 1_000)))
      } catch let error as AppleCoachFailure {
        results.append(.init(id: test.id, status: "error", text: nil, errorCode: error.code, milliseconds: Int(Date().timeIntervalSince(start) * 1_000)))
      }
      print("\(test.id): \(results.last!.status) (\(results.last!.milliseconds) ms)")
      let encoder = JSONEncoder()
      encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
      try encoder.encode(results).write(to: URL(fileURLWithPath: CommandLine.arguments[2]), options: .atomic)
    }
  }
}
