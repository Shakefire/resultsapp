// lib/core/config/backend_config.dart
import '../../features/authentication/services/auth_service.dart';
import '../../features/authentication/services/mock_auth_service.dart';

enum AppEnvironment {
  development,
  staging,
  production,
}

class BackendConfig {
  BackendConfig._();

  static const String rawEnvironment = String.fromEnvironment(
    'ENVIRONMENT',
    defaultValue: 'development',
  );

  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:8787',
  );

  static const bool useMockAuth = bool.fromEnvironment(
    'USE_MOCK_AUTH',
    defaultValue: true,
  );

  static AppEnvironment get environment {
    switch (rawEnvironment.toLowerCase()) {
      case 'production':
      case 'prod':
        return AppEnvironment.production;
      case 'staging':
      case 'stage':
        return AppEnvironment.staging;
      case 'development':
      case 'dev':
      default:
        return AppEnvironment.development;
    }
  }

  static bool get isProduction => environment == AppEnvironment.production;
  static bool get isStaging => environment == AppEnvironment.staging;
  static bool get isDevelopment => environment == AppEnvironment.development;

  static AuthService get authService => MockAuthService();
}
