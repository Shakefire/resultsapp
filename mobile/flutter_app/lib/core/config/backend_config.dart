// lib/core/config/backend_config.dart
import '../../features/authentication/services/auth_service.dart';
import '../../features/authentication/services/remote_auth_service.dart';

enum AppEnvironment {
  development,
  staging,
  production,
}

class BackendConfig {
  BackendConfig._();

  static const String rawEnvironment = String.fromEnvironment(
    'ENVIRONMENT',
    defaultValue: 'staging',
  );

  static const String _configuredBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: '',
  );

  static String get apiBaseUrl {
    if (_configuredBaseUrl.isNotEmpty) {
      return _configuredBaseUrl;
    }
    if (isStaging) {
      return 'https://electoral-results-v2-staging.hassankabeer8935.workers.dev';
    }
    if (isProduction) {
      return 'https://electoral-results-v2.hassankabeer8935.workers.dev';
    }
    return 'http://127.0.0.1:8787';
  }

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

  /// Authoritative authentication service powered by Cloudflare Worker & D1
  static AuthService get authService => RemoteAuthService.instance();
}
