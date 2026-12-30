import { OrderUpProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function OrderUpTVWrapper() {
  return (
    <OrderUpProvider>
      <TV />
    </OrderUpProvider>
  );
}

export function OrderUpMobileWrapper() {
  return (
    <OrderUpProvider>
      <Mobile />
    </OrderUpProvider>
  );
}
