import { LOG_COLORS } from './constants';
import type { LogLevel } from './types';

interface StylerOptions {
  namespace: string;
  level: LogLevel;
  location: string;
  formattedMessage: string;
}

/**
 * Get color for log level (browser only)
 */
function getColorForLevel(level: string): string {
  const currentLevel = level as keyof typeof LOG_COLORS;
  return LOG_COLORS[currentLevel] || '#fff';
}

class Styler {

  public static style(options: StylerOptions): { logMessage: string, logStyles: string[] } {
    const {
      namespace, level, location, formattedMessage,
    } = options;
    const levelColor = getColorForLevel(level);

    // Browser: Apply color only to the level
    // Use appropriate console method based on level for proper browser console filtering
    const logMessage = `%c[${namespace}] %c${level.toUpperCase()} %c${location}\n%c${formattedMessage}`;
    const logStyles = [
      'padding-bottom: 4px', // for namespace
      `color: ${levelColor}`, // for level
      'color: #aaa; padding-bottom: 4px', // for location
      '', // empty style for formattedMessage,
    ];

    return {
      logMessage,
      logStyles,
    };
  }

}

export default Styler;
