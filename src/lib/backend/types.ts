/** What the website needs from the billing backend (WHMCS, or the local demo store). */

export interface RegisterInput {
  firstname: string;
  lastname: string;
  email: string;
  phonenumber: string;
  address1: string;
  city: string;
  state: string;
  postcode: string;
  country: string;
  password: string;
}

export interface LoginResult {
  clientId: number;
  email: string;
  name: string;
}

export interface ClientDetails {
  id: number;
  firstname: string;
  lastname: string;
  email: string;
  phonenumber: string;
  address1: string;
  city: string;
  state: string;
  postcode: string;
  country: string;
  credit: number;
  currencyCode: string;
  currencyPrefix?: string;
}

export interface OrderLine {
  pid: number;
  cycle: string;
  /** domain to attach to a hosting product (optional) */
  domain?: string;
  /** WHMCS custom field id -> value */
  customfields?: Record<number, string>;
  /** servers (VPS/RDP/dedicated): hostname and root password */
  hostname?: string;
  rootpw?: string;
}

export interface DomainLine {
  domain: string;
  type: "register" | "transfer";
  years: number;
  eppcode?: string;
}

export interface OrderInput {
  clientId: number;
  products: OrderLine[];
  domains: DomainLine[];
  paymentMethod: string;
  promoCode?: string;
  currencyCode: string;
}

export interface OrderResult {
  orderId: number;
  invoiceId: number | null;
}

export interface PaymentMethod {
  module: string;
  name: string;
}

export interface InvoiceSummary {
  id: number;
  date: string;
  dueDate: string;
  total: number;
  status: string;
  currencyPrefix: string;
}

export interface Invoice extends InvoiceSummary {
  subtotal: number;
  tax: number;
  credit: number;
  balance: number;
  paymentMethod: string;
  items: { description: string; amount: number }[];
}

export interface PayableInvoice {
  id: number;
  clientId: number;
  status: string;
  balance: number;
  currencyCode: string;
  name: string;
  email: string;
}

export interface Service {
  id: number;
  name: string;
  group: string;
  domain: string;
  status: string;
  nextDueDate: string;
  amount: number;
  cycle: string;
  username?: string;
  ip?: string;
  /** Virtualizor VPS id, from the service's "vpsid" custom field (set by the WHMCS Virtualizor module) */
  vpsid?: number;
  /** extra IPs WHMCS assigned (VPS) */
  assignedIps?: string[];
  /** operating system chosen at order ("OS" custom field) */
  os?: string;
  /** cPanel server hostname (shared hosting) */
  serverHostname?: string;
  /** cPanel server IP (shared hosting) */
  serverIp?: string;
  /** disk usage in MB, as reported by WHMCS */
  diskUsage?: number;
  /** disk limit in MB; 0 = unlimited */
  diskLimit?: number;
  /** bandwidth usage in MB, as reported by WHMCS */
  bandwidthUsage?: number;
  /** bandwidth limit in MB; 0 = unlimited */
  bandwidthLimit?: number;
  /** WHMCS last usage update, "YYYY-MM-DD HH:mm:ss" */
  lastUpdated?: string;
  /** service registration date */
  registrationDate?: string;
  /** payment method display name */
  paymentMethod?: string;
}

/** One mailbox on a cPanel service. */
export interface EmailAccount {
  email: string;
  login: string;
  domain: string;
  /** MB; 0 = unlimited */
  quota: number;
  /** MB */
  used: number;
}

/**
 * cPanel details for a shared-hosting service. Server-only: the password and API
 * token must never be sent to the browser except in the one-time login handoff.
 */
export interface HostingAccess {
  serverHostname: string;
  serverIp?: string;
  username: string;
  domain: string;
  status: string;
  password?: string;
  apiToken?: string;
}

export interface Domain {
  id: number;
  domain: string;
  status: string;
  expiryDate: string;
  nextDueDate: string;
  registrationDate: string;
  registrar: string;
  /** auto-renew is on unless WHMCS has "Do Not Renew" set */
  autoRenew: boolean;
  idProtection: boolean;
  dnsManagement: boolean;
  emailForwarding: boolean;
  recurringAmount: number;
  regPeriod: number;
}

/** WHOIS contact fields, using the names shown in the website forms. */
export interface DomainContact {
  firstName: string;
  lastName: string;
  company: string;
  email: string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  postcode: string;
  country: string;
  phone: string;
}

export type DomainContactType = "registrant" | "admin" | "technical" | "billing";

/** WHOIS contact sets returned by the registrar. */
export type DomainContactSet = Partial<Record<DomainContactType, DomainContact>>;

export interface Ticket {
  id: number;
  tid: string;
  subject: string;
  status: string;
  lastReply: string;
  department: string;
}

export interface TicketMessage {
  name: string;
  date: string;
  message: string;
  /** true when written by CHV Host staff */
  staff: boolean;
}

export interface TicketThread extends Ticket {
  messages: TicketMessage[];
}

/** details a customer may change themselves */
export interface ProfileUpdate {
  firstname: string;
  lastname: string;
  phonenumber: string;
  address1: string;
  city: string;
  state: string;
  postcode: string;
}

export interface TldPrice {
  tld: string;
  register: number | null;
  transfer: number | null;
  renew: number | null;
  /** years each price covers: the shortest term WHMCS sells (1, but 2 for .ai) */
  years: { register: number; transfer: number; renew: number };
  /** Hot, New or Sale tag from WHMCS's Domain Pricing page */
  group?: string;
  /** whether WHMCS offers ID protection for this extension; undefined when it doesn't say */
  idProtect?: boolean;
}

export interface Department {
  id: number;
  name: string;
}

export interface Backend {
  kind: "whmcs" | "demo";
  register(input: RegisterInput): Promise<LoginResult>;
  login(email: string, password: string): Promise<LoginResult | null>;
  getClient(clientId: number): Promise<ClientDetails>;
  paymentMethods(): Promise<PaymentMethod[]>;
  addOrder(input: OrderInput): Promise<OrderResult>;
  invoices(clientId: number): Promise<InvoiceSummary[]>;
  /** returns null when the invoice does not belong to this client */
  invoice(clientId: number, invoiceId: number): Promise<Invoice | null>;
  /** invoice facts needed to take a payment (no owner check: callers compare clientId) */
  invoiceForPayment(invoiceId: number): Promise<PayableInvoice | null>;
  /** records a verified gateway payment against the invoice (WHMCS AddInvoicePayment) */
  addPayment(invoiceId: number, transactionId: string, amount: number, gateway: string): Promise<void>;
  services(clientId: number): Promise<Service[]>;
  /** the service's login password (root password for servers); null when not the client's or none set */
  servicePassword(clientId: number, serviceId: number): Promise<string | null>;
  /** cPanel login details for a shared-hosting service; null for other products or another client */
  hostingAccess(clientId: number, serviceId: number): Promise<HostingAccess | null>;
  /** stores a new service password in billing after the server password has been changed */
  updateServicePassword(clientId: number, serviceId: number, password: string): Promise<void>;
  domains(clientId: number): Promise<Domain[]>;
  /** one domain, only when it belongs to this client */
  domain(clientId: number, domainId: number): Promise<Domain | null>;
  /** current nameservers from the registrar; empty when the registrar has none */
  domainNameservers(clientId: number, domainId: number): Promise<string[]>;
  updateDomainNameservers(clientId: number, domainId: number, nameservers: string[]): Promise<void>;
  /** "locked", "unlocked", or "unknown" when the registrar cannot report it */
  domainLock(clientId: number, domainId: number): Promise<"locked" | "unlocked" | "unknown">;
  updateDomainLock(clientId: number, domainId: number, locked: boolean): Promise<void>;
  /** WHOIS contacts, null when the registrar does not expose them */
  domainContacts(clientId: number, domainId: number): Promise<DomainContactSet | null>;
  updateDomainContacts(clientId: number, domainId: number, type: DomainContactType, contact: DomainContact): Promise<void>;
  /** EPP/transfer code; null when the registrar emails it to the customer instead */
  domainEpp(clientId: number, domainId: number): Promise<string | null>;
  updateDomainAutoRenew(clientId: number, domainId: number, autoRenew: boolean): Promise<void>;
  toggleDomainIdProtect(clientId: number, domainId: number, enabled: boolean): Promise<void>;
  tickets(clientId: number): Promise<Ticket[]>;
  departments(): Promise<Department[]>;
  openTicket(clientId: number, deptId: number, subject: string, message: string): Promise<{ tid: string }>;
  /** returns null when the ticket does not belong to this client */
  ticket(clientId: number, ticketId: number): Promise<TicketThread | null>;
  replyTicket(clientId: number, ticketId: number, message: string): Promise<void>;
  closeTicket(clientId: number, ticketId: number): Promise<void>;
  updateProfile(clientId: number, input: ProfileUpdate): Promise<void>;
  /** starts the billing system's password reset email; silent when the email is unknown */
  resetPassword(email: string): Promise<void>;
  /** change the login and billing email; checks the current password first */
  changeEmail(clientId: number, currentEmail: string, password: string, newEmail: string): Promise<void>;
  /** change the login password; checks the current password first */
  changePassword(clientId: number, email: string, current: string, next: string): Promise<void>;
  /** people who can sign in to this account (owner first) */
  accountUsers(clientId: number): Promise<AccountUser[]>;
  /** email an invite so someone can manage this account with their own login */
  inviteUser(clientId: number, email: string, permissions: string[]): Promise<void>;
  /** take away another user's access (never the owner) */
  removeUser(clientId: number, userId: number): Promise<void>;
  /** price and term for registering (default) or transferring a domain with this extension; null when not sold */
  tldPrice(tld: string, currencyCode: string, type?: "register" | "transfer"): Promise<{ amount: number; years: number } | null>;
  /** every extension WHMCS sells, with register, transfer and renew prices for the shortest term; throws when WHMCS can't be read */
  tldPriceList(currencyCode: string): Promise<TldPrice[]>;
}

export interface AccountUser {
  id: number;
  name: string;
  email: string;
  owner: boolean;
}

export class BackendError extends Error {
  /** message safe to show to the customer */
  constructor(public userMessage: string, detail?: string) {
    super(detail ?? userMessage);
  }
}
