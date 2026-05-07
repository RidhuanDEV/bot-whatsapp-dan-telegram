export interface WhatsAppMessage {
  from: string;
  type: string;
  text?: { body: string };
}

export interface WebhookPayload {
  object: 'whatsapp_business_account';
  entry: Array<{
    changes: Array<{
      value: {
        messages?: WhatsAppMessage[];
      };
    }>;
  }>;
}

export interface MessageJobData {
  senderPhone: string;
  textMessage: string;
}
