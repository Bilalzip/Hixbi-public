export interface Message {
    id: string;
    content: string;
    role: 'user' | 'assistant';
    timestamp: Date;
    model?: string;
  }
  
  export interface ChatSession {
    id: string;
    title: string;
    createdAt: Date;
    lastMessage?: string;
  }


  export type SidebarProfile = {
    subscription?: {
      plan: "free" | "pro";
      status: "active" | "cancelled" | "expired" | "suspended";
      cancelAtPeriodEnd?: boolean;
      currentPeriodEnd?: string;
    };
  };
  