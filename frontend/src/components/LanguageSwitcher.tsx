import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Menu, Transition } from '@headlessui/react';
import { LanguageIcon, ChevronDownIcon } from '@heroicons/react/24/outline';

const languages = [
  { code: 'ru', label: 'Русский', short: 'RU' },
  { code: 'kk', label: 'Қазақша', short: 'KK' },
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'tr', label: 'Türkçe', short: 'TR' },
];

export const LanguageSwitcher = () => {
  const { i18n } = useTranslation();

  const changeLanguage = (lng: string) => {
    localStorage.setItem('i18nextLng', lng);
    document.documentElement.lang = lng;
    i18n.changeLanguage(lng);
  };

  const currentCode = (i18n.resolvedLanguage || i18n.language || 'ru').split('-')[0];
  const currentLang = languages.find((language) => language.code === currentCode) || languages[0];

  return (
    <div className="relative z-50 flex items-center">
      <Menu as="div" className="relative inline-block text-left">
        <div>
          <Menu.Button
            aria-label="Выбор языка"
            className="flex items-center gap-1.5 p-2 rounded-xl border border-transparent dark:border-white/10 hover:bg-black hover:text-white dark:hover:bg-white/10 text-black dark:text-gray-300 dark:hover:text-white transition-all hover:scale-105"
          >
            <LanguageIcon className="w-5 h-5" />
            <span className="text-sm font-medium">{currentLang.short}</span>
            <ChevronDownIcon className="w-3 h-3 opacity-60" />
          </Menu.Button>
        </div>

        <Transition
          as={Fragment}
          enter="transition ease-out duration-100"
          enterFrom="transform opacity-0 scale-95"
          enterTo="transform opacity-100 scale-100"
          leave="transition ease-in duration-75"
          leaveFrom="transform opacity-100 scale-100"
          leaveTo="transform opacity-0 scale-95"
        >
          <Menu.Items className="absolute right-0 mt-2 w-36 origin-top-right divide-y divide-gray-100 dark:divide-white/5 rounded-xl bg-white dark:bg-[#1a1b26] border border-gray-100 dark:border-white/10 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none">
            <div className="px-1 py-1">
              {languages.map((language) => (
                <Menu.Item key={language.code}>
                  {({ active }) => (
                    <button
                      onClick={() => changeLanguage(language.code)}
                      className={`${
                        active
                          ? 'bg-primary-50 dark:bg-white/10 text-primary-600 dark:text-primary-400'
                          : 'text-gray-700 dark:text-gray-300'
                      } group flex w-full items-center rounded-lg px-3 py-2 text-sm transition-colors`}
                    >
                      {language.label}
                    </button>
                  )}
                </Menu.Item>
              ))}
            </div>
          </Menu.Items>
        </Transition>
      </Menu>
    </div>
  );
};
