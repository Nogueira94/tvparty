import { QuizGameProvider } from './context.tsx';
import TV from './TV.tsx';
import Mobile from './Mobile.tsx';

export function QuizBattleTVWrapper() {
  return (
    <QuizGameProvider>
      <TV />
    </QuizGameProvider>
  );
}

export function QuizBattleMobileWrapper() {
  return (
    <QuizGameProvider>
      <Mobile />
    </QuizGameProvider>
  );
}
