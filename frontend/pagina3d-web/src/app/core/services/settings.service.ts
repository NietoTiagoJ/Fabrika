export interface SettingsData {

  company: {
    name: string;
    legal_name: string;
    tax_id: string;
  };

  language: string;

  currencies: any[];

  taxes: any[];

  warehouses: any[];

  numeration: any[];

  users: any[];

  integrations: any[];

  notifications: any[];

  automations: any[];

}