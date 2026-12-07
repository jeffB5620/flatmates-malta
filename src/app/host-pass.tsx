import { PassView } from './pass';

// Hosts pay before their room goes live, at the end of onboarding.
export default function HostPassScreen() {
  return <PassView kind="host" />;
}
