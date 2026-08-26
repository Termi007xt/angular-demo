import { Directive, inject, input, signal } from '@angular/core';
import { ToastService } from './toast-service';

/**
 * ============================================================================
 * A DIRECTIVE — this is what a higher-order component becomes
 * ============================================================================
 *
 * USAGE:  <button [appCopyToClipboard]="product().id">Copy SKU</button>
 *
 * WHAT YOU WOULD HAVE DONE IN REACT
 *
 *   // a HOC
 *   const withCopy = (Wrapped) => (props) => {
 *     const [copied, setCopied] = useState(false);
 *     const onClick = () => { navigator.clipboard.writeText(props.text); setCopied(true); };
 *     return <Wrapped {...props} onClick={onClick} copied={copied} />;
 *   };
 *
 *   // or a custom hook, and then you still have to wire onClick yourself
 *   const { copy, copied } = useCopy(text);
 *   <button onClick={() => copy()}>{copied ? 'Copied' : 'Copy'}</button>
 *
 * WHY THE DIRECTIVE IS DIFFERENT, and genuinely better here:
 *
 * A HOC wraps a component and returns a NEW component — it changes the tree,
 * it changes the displayName, and it can only apply to components you control.
 * A directive ATTACHES BEHAVIOUR TO AN ELEMENT THAT ALREADY EXISTS. There is
 * no wrapper, no extra node, no forwarding of refs and props.
 *
 * It also works on ANY element: a <button>, a <div>, a third-party component's
 * host element. That is the capability React never had a clean answer for —
 * "add this behaviour to that element over there" always meant wrapping.
 *
 * `host: { … }` binds DOM events and attributes declaratively. `(click)` here
 * is the same event syntax you would write in a template.
 *
 * WHEN TO REACH FOR A DIRECTIVE:
 *   · cross-cutting DOM behaviour: tooltips, autofocus, click-outside,
 *     analytics tracking, drag handles, intersection observers
 *   · anything you would have written as a HOC or a render-prop wrapper
 *
 * WHEN NOT TO: if it renders markup, it is a component.
 */
@Directive({
  selector: '[appCopyToClipboard]',
  host: {
    '(click)': 'copy()',
    '[attr.data-copied]': 'copied()',
    '[attr.title]': 'copied() ? "Copied" : "Copy to clipboard"',
  },
})
export class CopyToClipboard {
  private readonly toasts = inject(ToastService);

  /**
   * An input named the same as the selector — so `[appCopyToClipboard]="x"`
   * both applies the directive AND passes the value. This is the standard
   * Angular idiom for a single-value directive.
   */
  readonly appCopyToClipboard = input.required<string>();

  protected readonly copied = signal(false);

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.appCopyToClipboard());
      this.copied.set(true);
      this.toasts.show('Copied to clipboard', 'success', 1800);

      // Reset the flag. A signal write from a timer is fine in a zoneless app —
      // writing the SIGNAL is what notifies Angular. Mutating a plain field
      // here would silently do nothing.
      setTimeout(() => this.copied.set(false), 1800);
    } catch {
      this.toasts.show('Clipboard access was blocked by the browser', 'error');
    }
  }
}
