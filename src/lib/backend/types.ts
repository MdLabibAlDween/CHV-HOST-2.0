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

export interface InvoiceItem {
  description: string;
  amount: number;
  /** WHMCS line type; the Gateway Fees addon uses "Fee" */
  type?: string;
}

export interface Invoice extends InvoiceSummary {
  subtotal: number;
  tax: number;
  credit: number;
  balance: number;
  paymentMethod: string;
  items: InvoiceItem[];
  notes?: string;
  datePaid?: string;
}

/** Line item description used on invoices created by the customer portal "Add funds" page. */
export const CREDIT_TOPUP_PREFIX = "Account credit top-up";

export interface PayableInvoice {
  id: number;
  clientId: number;
  status: string;
  balance: number;
  currencyCode: string;
  name: string;
  email: string;
  /** true when the chargeable line items are an account credit top-up (ignores gateway fee lines) */
  creditTopUp?: boolean;
  /** the top-up amount to credit in the invoice currency (excludes any gateway fee) */
  creditAmount?: number;
  /** billing details some gateways (EPS) need to start a payment */
  phone?: string;
  address1?: string;
  address2?: string;
  city?: string;
  state?: string;
  postcode?: string;
  country?: string;
}

export interface CustomerOrderItem {
  type: string;
  product: string;
  domain: string;
  billingCycle: string;
  amount: number;
  status: string;
  relid: number;
}

export interface CustomerOrder {
  id: number;
  ordernum: string;
  date: string;
  status: string;
  total: number;
  currencyPrefix: string;
  currencySuffix: string;
  invoiceId: number;
  paymentMethodName: string;
  items: CustomerOrderItem[];
}

export interface CustomerTransaction {
  id: number;
  date: string;
  gateway: string;
  description: string;
  amountIn: number;
  amountOut: number;
  fees: number;
  transid: string;
  invoiceId: number;
}

export interface QuoteItem {
  id: number;
  description: string;
  quantity: number;
  unitPrice: number;
  discount: number;
}

export interface CustomerQuote {
  id: number;
  subject: string;
  stage: string;
  dateCreated: string;
  validUntil: string;
  dateAccepted: string;
  total: number;
  subtotal: number;
  currencyPrefix: string;
  notes: string;
  items: QuoteItem[];
}

export interface ContactInput {
  firstname: string;
  lastname: string;
  companyname: string;
  email: string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  postcode: string;
  country: string;
  phonenumber: string;
}

export interface CustomerContact extends ContactInput {
  id: number;
}

export interface Announcement {
  id: number;
  date: string;
  title: string;
  /** HTML written by staff in WHMCS; sanitise before rendering */
  body: string;
}

export type CancelRequestType = "Immediate" | "End of Billing Period";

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
  /**
   * Sets the invoice's payment method and re-applies the WHMCS Gateway Fees addon
   * (updates the fee line + totals) when the invoice is unpaid. Returns the
   * refreshed invoice; null when it does not belong to this client.
   */
  setInvoiceGateway(clientId: number, invoiceId: number, gateway: string): Promise<Invoice | null>;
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
  /** order history for this client, newest first */
  orders(clientId: number): Promise<CustomerOrder[]>;
  /** recorded payments / transactions for this client, newest first */
  transactions(clientId: number): Promise<CustomerTransaction[]>;
  /** quotes sent to this client */
  quotes(clientId: number): Promise<CustomerQuote[]>;
  /** accepts a delivered quote (creates its invoice); refuses quotes of other clients */
  acceptQuote(clientId: number, quoteId: number): Promise<void>;
  /** billing contacts saved on the client account */
  contacts(clientId: number): Promise<CustomerContact[]>;
  addContact(clientId: number, input: ContactInput): Promise<void>;
  updateContact(clientId: number, contactId: number, input: ContactInput): Promise<void>;
  deleteContact(clientId: number, contactId: number): Promise<void>;
  /** published WHMCS announcements, newest first */
  announcements(): Promise<Announcement[]>;
  /** asks WHMCS to cancel a service (ownership is checked here); nothing is terminated at once */
  cancelRequest(clientId: number, serviceId: number, type: CancelRequestType, reason: string): Promise<void>;
  /** creates an unpaid invoice that adds account credit once paid; returns the invoice id */
  createTopUpInvoice(clientId: number, amount: number): Promise<number>;
  /** adds the top-up credit after its invoice is paid; must be safe to call more than once */
  applyTopUpCredit(clientId: number, invoiceId: number, amount: number): Promise<void>;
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
