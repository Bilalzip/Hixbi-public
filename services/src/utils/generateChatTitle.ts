export function generateChatTitle(firstUserMessage: string): string {
    // Clean and truncate the message
    const cleanMessage = firstUserMessage
      .trim()
      .replace(/\n+/g, ' ') // Replace newlines with spaces
      .replace(/\s+/g, ' ') // Replace multiple spaces with single space
      .substring(0, 50); // Limit to 50 characters
  
    // If message is short enough, return as is
    if (cleanMessage.length <= 50) {
      return cleanMessage;
    }
  
    // Find the last complete word within the limit
    const lastSpaceIndex = cleanMessage.lastIndexOf(' ');
    if (lastSpaceIndex > 20) { // Don't cut too short
      return cleanMessage.substring(0, lastSpaceIndex) + '...';
    }
  
    return cleanMessage + '...';
  }