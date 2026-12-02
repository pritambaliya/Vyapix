import React from 'react';
import { Keyboard } from 'lucide-react';
import Modal from '../common/Modal';
import Button from '../common/Button';

const SHORTCUT_GROUPS = [
  {
    title: 'Product Navigation',
    items: [
      { keys: ['↑', '↓', '←', '→'], desc: 'Move across product grid' },
      { keys: ['Enter'], desc: 'Add selected product to cart' },
    ],
  },
  {
    title: 'Variant Selection',
    items: [
      { keys: ['1', '–', '9'], desc: 'Add numbered variant of selected product' },
    ],
  },
  {
    title: 'Cart Management',
    items: [
      { keys: ['F4'], desc: 'Focus billing cart' },
      { keys: ['↑', '↓'], desc: 'Select previous / next cart item' },
      { keys: ['+'], desc: 'Increase selected item quantity' },
      { keys: ['-', 'Backspace'], desc: 'Decrease selected item quantity' },
      { keys: ['Delete'], desc: 'Remove selected item from cart' },
    ],
  },
  {
    title: 'Search',
    items: [
      { keys: ['F2'], desc: 'Focus product search / barcode input' },
      { keys: ['Enter'], desc: 'Add barcode match or highlighted result' },
      { keys: ['Esc'], desc: 'Clear search input' },
    ],
  },
  {
    title: 'Payment',
    items: [
      { keys: ['F8'], desc: 'Open payment checkout' },
      { keys: ['Enter'], desc: 'Confirm payment when focused' },
      { keys: ['Esc'], desc: 'Close active modal without losing cart' },
    ],
  },
];

export const KeyboardShortcutsModal = ({ isOpen, onClose }) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="POS Keyboard Shortcuts"
      subtitle="Complete billing faster without leaving the keyboard"
      maxWidth="max-w-2xl"
      footer={
        <Button variant="primary" size="sm" onClick={onClose}>
          Got it
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {SHORTCUT_GROUPS.map((group) => (
          <div
            key={group.title}
            className="rounded-xl border border-orange-100 bg-white p-3.5 shadow-xs"
          >
            <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-700">
              <Keyboard className="h-3.5 w-3.5" />
              {group.title}
            </h4>

            <div className="space-y-2">
              {group.items.map((item) => (
                <div
                  key={item.desc}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-slate-600">{item.desc}</span>
                  <div className="flex shrink-0 items-center gap-1">
                    {item.keys.map((k, idx) =>
                      k === '–' ? (
                        <span key={idx} className="text-slate-400">
                          –
                        </span>
                      ) : (
                        <kbd
                          key={`${k}-${idx}`}
                          className="rounded-md border border-orange-200 bg-orange-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-orange-800"
                        >
                          {k}
                        </kbd>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
};

export default KeyboardShortcutsModal;
