"use client";

import { startTransition, useActionState, useState } from "react";
import { setServerSetupAction } from "@/app/actions/customer";
import { inputCls } from "@/lib/ui-classes";

export interface OsChoice {
  name: string;
  label: string;
  distro: string;
}

/** Operating system + hostname for a VPS / RDP / server in the cart (no domain for servers). */
export function ServerSetup({
  id,
  templates,
  needsOs,
  os,
  hostname,
}: {
  id: string;
  templates: OsChoice[];
  needsOs: boolean;
  os: string;
  hostname: string;
}) {
  const [state, action, pending] = useActionState(setServerSetupAction, null);
  // controlled, so a refused save (e.g. bad hostname) keeps what the customer typed
  const [osValue, setOsValue] = useState(os);
  const [host, setHost] = useState(hostname);
  const groups = new Map<string, OsChoice[]>();
  for (const t of templates) groups.set(t.distro, [...(groups.get(t.distro) ?? []), t]);

  return (
    <form
      // React resets a form after its action runs, which blanks the OS menu: submit by hand instead
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="mt-4 rounded-xl border border-line bg-page/40 p-4">
      <input type="hidden" name="id" value={id} />
      <p className="mb-3 text-sm font-semibold text-heading">Server setup</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {needsOs ? (
          <label className="block text-sm">
            <span className="mb-1.5 block text-ink-dim">
              Operating system <span className="text-bad">*</span>
            </span>
            {templates.length ? (
              <select name="os" value={osValue} onChange={(e) => setOsValue(e.target.value)} required className={`${inputCls} !py-2 text-sm`}>
                <option value="" disabled>
                  Choose an operating system
                </option>
                {[...groups.entries()].map(([distro, list]) => (
                  <optgroup key={distro} label={distro.charAt(0).toUpperCase() + distro.slice(1)}>
                    {list.map((t) => (
                      <option key={t.name} value={t.name}>
                        {t.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            ) : (
              <input name="os" value={osValue} onChange={(e) => setOsValue(e.target.value)} required maxLength={120} placeholder="e.g. Ubuntu 22.04" className={`${inputCls} !py-2 text-sm`} />
            )}
          </label>
        ) : null}
        <label className="block text-sm">
          <span className="mb-1.5 block text-ink-dim">
            Hostname <span className="text-bad">*</span>
          </span>
          <input
            name="hostname"
            value={host}
            onChange={(e) => setHost(e.target.value)}
            required
            maxLength={253}
            autoComplete="off"
            spellCheck={false}
            placeholder="server1 or vps.yourdomain.com"
            className={`${inputCls} !py-2 text-sm`}
          />
        </label>
      </div>
      <p className="mt-2 text-xs text-ink-dim">You set the root password at checkout. Your server is created automatically once the invoice is paid.</p>
      <div className="mt-3 flex items-center gap-3">
        <button disabled={pending} className="btn btn-ghost !py-2 text-sm">
          {pending ? "Saving…" : "Save server setup"}
        </button>
        {state?.error ? <span className="text-xs text-bad">{state.error}</span> : state?.ok ? <span className="text-xs text-good">{state.ok}</span> : null}
      </div>
    </form>
  );
}

const PW_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#%^*_+=";

/** 16 random characters that always include upper, lower, digit and a symbol. */
function generatePassword() {
  const pick = (set: string) => set[crypto.getRandomValues(new Uint32Array(1))[0] % set.length];
  for (;;) {
    const pw = Array.from({ length: 16 }, () => pick(PW_CHARS)).join("");
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw) && /[0-9]/.test(pw) && /[!@#%^*_+=]/.test(pw)) return pw;
  }
}

/** Root password for one server, typed at checkout and sent with the order (never stored by the site). */
export function RootPasswordField({ id, title, hostname }: { id: string; title: string; hostname: string }) {
  const [value, setValue] = useState("");
  const [show, setShow] = useState(false);
  return (
    <div className="rounded-xl border border-line bg-surface-2 p-4">
      <label htmlFor={`pw-${id}`} className="block text-sm font-semibold text-heading">
        Root password for {title}
        {hostname ? <span className="font-normal text-ink-dim"> · {hostname}</span> : null}
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          id={`pw-${id}`}
          name={`rootpw_${id}`}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          required
          minLength={10}
          maxLength={64}
          autoComplete="new-password"
          className={`${inputCls} !py-2 min-w-0 flex-1 font-mono text-sm`}
        />
        <button type="button" onClick={() => setShow((s) => !s)} className="btn btn-ghost !py-2 text-sm">
          {show ? "Hide" : "Show"}
        </button>
        <button
          type="button"
          onClick={() => {
            setValue(generatePassword());
            setShow(true);
          }}
          className="btn btn-ghost !py-2 text-sm"
        >
          Generate
        </button>
      </div>
      <p className="mt-2 text-xs text-ink-dim">
        10+ characters with an uppercase letter, a lowercase letter and a number. Symbols allowed: ! @ # % ^ * _ + = . , : -. Save it somewhere safe: you
        log in to the server with it.
      </p>
    </div>
  );
}
