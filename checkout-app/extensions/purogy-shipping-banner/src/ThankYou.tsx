import { render } from 'preact';

import { Reconvert } from './Reconvert';

/* The thank-you page is the one moment the buyer is still in the flow, so this
   is the surface that gets the countdown. */
export default function extension() {
  render(<Reconvert urgent source="thankyou" />, document.body);
}
