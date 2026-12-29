/** A valid IP address in its short form, or null. An IPv4 address written as IPv6 becomes IPv4. */
export function parseAddress(value) {
  if (/^[\d.]+$/.test(value)) return hostOf(value) === value ? value : null;
  if (!/^[\da-f:.]+$/i.test(value)) return null;

  const address = hostOf(`[${value}]`)?.slice(1, -1) ?? null;
  const mapped = address?.match(/^::ffff:([\da-f]+):([\da-f]+)$/); // ::ffff:cb00:7107 is 203.0.113.7
  if (!mapped) return address;
  return mapped.slice(1).map((group) => parseInt(group, 16)).flatMap((n) => [n >> 8, n & 255]).join('.');
}

/**
 * Who counts as one visitor: an IPv4 address, or the first half (/64) of an IPv6
 * one, because one connection usually has all of it. No address, one shared key.
 */
export function visitorOf(address) {
  if (!address?.includes(':')) return address ?? 'unknown';
  const [left, right] = address.split('::').map((half) => half.split(':').filter(Boolean));
  const zeros = Array(8 - left.length - (right?.length ?? 0)).fill('0');
  return `${[...left, ...zeros, ...(right ?? [])].slice(0, 4).join(':')}::/64`;
}

/** The URL parser gives every address one spelling, and refuses what is not one. */
function hostOf(host) {
  return URL.canParse(`http://${host}`) ? new URL(`http://${host}`).hostname : null;
}
