import { CodeBreakerProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function CodeBreakerTVWrapper() {
  return (
    <CodeBreakerProvider>
      <TV />
    </CodeBreakerProvider>
  );
}

export function CodeBreakerMobileWrapper() {
  return (
    <CodeBreakerProvider>
      <Mobile />
    </CodeBreakerProvider>
  );
}
