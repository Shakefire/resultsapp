// lib/core/utils/currency_formatter.dart
// Client-side ISO 4217 Currency and Numerical Formatter

enum CurrencyCode {
  ngn,
  usd,
  eur,
  gbp,
}

class CurrencyConfig {
  const CurrencyConfig({
    required this.code,
    required this.symbol,
    required this.minorUnitFactor,
    required this.name,
  });

  final String code;
  final String symbol;
  final int minorUnitFactor;
  final String name;
}

class CurrencyFormatter {
  CurrencyFormatter._();

  static const Map<CurrencyCode, CurrencyConfig> configs = {
    CurrencyCode.ngn: CurrencyConfig(
      code: 'NGN',
      symbol: '₦',
      minorUnitFactor: 100,
      name: 'Nigerian Naira',
    ),
    CurrencyCode.usd: CurrencyConfig(
      code: 'USD',
      symbol: '\$',
      minorUnitFactor: 100,
      name: 'US Dollar',
    ),
    CurrencyCode.eur: CurrencyConfig(
      code: 'EUR',
      symbol: '€',
      minorUnitFactor: 100,
      name: 'Euro',
    ),
    CurrencyCode.gbp: CurrencyConfig(
      code: 'GBP',
      symbol: '£',
      minorUnitFactor: 100,
      name: 'British Pound',
    ),
  };

  /// Formats integer minor units (kobo) as currency string (e.g. 125050 -> "₦1,250.50")
  static String formatMinorUnits(int minorUnits, {CurrencyCode currency = CurrencyCode.ngn}) {
    final config = configs[currency] ?? configs[CurrencyCode.ngn]!;
    final isNegative = minorUnits < 0;
    final absUnits = minorUnits.abs();
    final whole = absUnits ~/ config.minorUnitFactor;
    final frac = absUnits % config.minorUnitFactor;

    final wholeStr = _formatWithCommas(whole);
    final fracStr = frac.toString().padLeft(2, '0');
    final sign = isNegative ? '-' : '';

    return '$sign${config.symbol}$wholeStr.$fracStr';
  }

  /// Formats an integer count with comma thousand separators (e.g. 176846 -> "176,846")
  static String formatInteger(int number) {
    return _formatWithCommas(number);
  }

  /// Parses a decimal currency string (e.g. "1,250.50") into integer minor units without float arithmetic
  static int? parseToMinorUnits(String input, {CurrencyCode currency = CurrencyCode.ngn}) {
    final cleaned = input.replaceAll(',', '').replaceAll(' ', '').replaceAll('₦', '').replaceAll('\$', '').trim();
    if (cleaned.isEmpty) return null;

    final isNegative = cleaned.startsWith('-');
    final absCleaned = isNegative ? cleaned.substring(1) : cleaned;

    final parts = absCleaned.split('.');
    if (parts.length > 2) return null;

    final wholePart = int.tryParse(parts[0]);
    if (wholePart == null) return null;

    int fracPart = 0;
    if (parts.length == 2) {
      final fracStr = parts[1].padRight(2, '0');
      if (fracStr.length > 2) return null; // Reject excess precision
      fracPart = int.tryParse(fracStr) ?? 0;
    }

    final totalMinor = (wholePart * 100) + fracPart;
    return isNegative ? -totalMinor : totalMinor;
  }

  static String _formatWithCommas(int value) {
    final isNegative = value < 0;
    final absStr = value.abs().toString();
    final buffer = StringBuffer();
    final len = absStr.length;

    for (int i = 0; i < len; i++) {
      if (i > 0 && (len - i) % 3 == 0) {
        buffer.write(',');
      }
      buffer.write(absStr[i]);
    }

    return isNegative ? '-$buffer' : buffer.toString();
  }
}
