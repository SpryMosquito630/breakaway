import Foundation
import FoundationModels

// Availability only: never changes settings or initiates generation/downloads.
if #available(macOS 26.0, *) {
  let model = SystemLanguageModel.default
  let status: String
  switch model.availability {
  case .available: status = "available"
  case .unavailable(.appleIntelligenceNotEnabled): status = "disabled"
  case .unavailable(.deviceNotEligible): status = "unsupported"
  case .unavailable(.modelNotReady): status = "notReady"
  case .unavailable: status = "unavailable"
  }
  print("{\"status\":\"\(status)\",\"platform\":\"macOS\",\"engine\":\"SystemLanguageModel.default\"}")
} else {
  print("{\"status\":\"unsupported\",\"reason\":\"macOS 26 required\"}")
}
