import type { FC } from 'react';
import { ConfirmationOverlay } from './ConfirmationOverlay';
import { useContentStore } from './content-store';

interface Props {
  onFillAll(): void;
}

export const ContentApp: FC<Props> = ({ onFillAll }) => {
  const visible = useContentStore((s) => s.overlayVisible);
  const dismiss = useContentStore((s) => s.dismissOverlay);

  return (
    <div className="jf-root">
      {visible && <ConfirmationOverlay onFillAll={onFillAll} onClose={dismiss} />}
    </div>
  );
};
