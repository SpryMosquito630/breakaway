Pod::Spec.new do |s|
  s.name = 'BreakawayAppleCoach'
  s.version = '0.1.0'
  s.summary = 'Local Apple Foundation Models Coach for Breakaway'
  s.description = 'Text coaching using the on-device SystemLanguageModel only.'
  s.license = { :type => 'UNLICENSED' }
  s.author = 'Breakaway'
  s.homepage = 'https://expo.dev'
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.source = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
  # Keep older iOS installations launchable; every framework call is OS gated.
  s.weak_frameworks = 'FoundationModels'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
