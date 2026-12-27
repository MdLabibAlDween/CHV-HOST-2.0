import { backend, BackendError, type CustomerContact } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { PageTitle } from "@/components/PortalUi";
import { ContactForm, DeleteContactButton } from "@/components/PortalForms";

export const metadata = { title: "Contacts", robots: { index: false } };

function addressOf(c: CustomerContact) {
  return [c.address1, c.address2, [c.city, c.state, c.postcode].filter(Boolean).join(", "), c.country].filter(Boolean).join(", ");
}

export default async function ContactsPage() {
  const c = await requireCustomer("/account/contacts");
  let contacts: CustomerContact[] = [];
  let problem = "";
  try {
    contacts = await backend().contacts(c.clientId);
  } catch (e) {
    if (!(e instanceof BackendError)) throw e;
    problem = e.userMessage;
  }
  return (
    <div className="max-w-4xl space-y-6">
      <PageTitle title="Contacts" />
      <p className="-mt-4 text-sm text-ink-dim">
        Extra contacts on your account, for example a developer, accountant or someone who manages domains for you. They are saved in WHMCS and can be chosen for domains and invoices.
      </p>

      {problem ? (
        <p className="rounded-2xl border border-line bg-surface p-6 text-sm text-ink-dim">{problem}</p>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="font-semibold text-heading">Saved contacts</h2>
            {contacts.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line p-6 text-sm text-ink-dim">No extra contacts yet. Add one below.</p>
            ) : (
              contacts.map((ct) => (
                <article key={ct.id} className="rounded-2xl border border-line bg-surface p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-heading">
                        {[ct.firstname, ct.lastname].filter(Boolean).join(" ") || ct.email}
                        {ct.companyname ? <span className="ml-2 text-sm font-normal text-ink-dim">{ct.companyname}</span> : null}
                      </h3>
                      <p className="mt-1 text-sm text-ink-dim">
                        {ct.email}
                        {ct.phonenumber ? ` · ${ct.phonenumber}` : ""}
                      </p>
                      <p className="mt-1 text-xs text-ink-dim">{addressOf(ct) || "—"}</p>
                    </div>
                    <DeleteContactButton contactId={ct.id} />
                  </div>
                  <details className="mt-4 border-t border-line pt-3">
                    <summary className="cursor-pointer text-sm font-medium text-blue-400">Edit contact</summary>
                    <div className="mt-4">
                      <ContactForm contact={ct} />
                    </div>
                  </details>
                </article>
              ))
            )}
          </section>

          <section className="rounded-2xl border border-line bg-surface p-6">
            <h2 className="mb-4 font-semibold text-heading">Add a contact</h2>
            <ContactForm />
          </section>
        </>
      )}
    </div>
  );
}
