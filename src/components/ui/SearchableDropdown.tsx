import { useEffect, useMemo, useRef, useState } from 'react';

export interface SearchableDropdownOption {
    value: string;
    label: string;
}

interface SearchableDropdownProps {
    label?: string;
    options: SearchableDropdownOption[];
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    searchPlaceholder?: string;
    className?: string;
    disabled?: boolean;
}

const SearchableDropdown = ({
    label,
    options,
    value,
    onChange,
    placeholder = 'All',
    searchPlaceholder = 'Search...',
    className = '',
    disabled = false,
}: SearchableDropdownProps) => {
    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(0);
    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const filteredOptions = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return options;
        return options.filter((o) => o.label.toLowerCase().includes(q));
    }, [options, query]);

    const menuOptions: SearchableDropdownOption[] = [
        { value: '', label: placeholder },
        ...filteredOptions,
    ];

    const selectedLabel = options.find((o) => o.value === value)?.label || placeholder;

    useEffect(() => {
        if (isOpen) {
            setQuery('');
            setHighlightedIndex(0);
            const timer = setTimeout(() => inputRef.current?.focus(), 0);
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const handleClickOutside = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isOpen]);

    const selectOption = (option: SearchableDropdownOption) => {
        onChange(option.value);
        setIsOpen(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setHighlightedIndex((i) => Math.min(i + 1, menuOptions.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setHighlightedIndex((i) => Math.max(i - 1, 0));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const option = menuOptions[highlightedIndex];
            if (option) selectOption(option);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            setIsOpen(false);
        }
    };

    return (
        <div ref={containerRef} className={`relative ${className}`}>
            {label && (
                <label className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
            )}
            <button
                type="button"
                disabled={disabled}
                onClick={() => setIsOpen((o) => !o)}
                className="w-full flex items-center justify-between px-3 py-2 bg-white border border-gray-300 rounded-lg text-left text-sm focus:outline-2 focus:outline-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
                <span className={value ? 'text-gray-900' : 'text-gray-500'}>{selectedLabel}</span>
                <svg
                    className="fill-current h-4 w-4 text-gray-500 flex-shrink-0 ml-2"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                >
                    <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" />
                </svg>
            </button>

            {isOpen && (
                <div className="absolute z-30 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg">
                    <div className="p-2 border-b border-gray-100">
                        <input
                            ref={inputRef}
                            type="text"
                            value={query}
                            onChange={(e) => {
                                setQuery(e.target.value);
                                setHighlightedIndex(0);
                            }}
                            onKeyDown={handleKeyDown}
                            placeholder={searchPlaceholder}
                            className="w-full px-2 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-2 focus:outline-blue-500"
                        />
                    </div>
                    <div className="max-h-60 overflow-y-auto py-1">
                        {menuOptions.map((option, index) => (
                            <button
                                type="button"
                                key={option.value || '__all__'}
                                onClick={() => selectOption(option)}
                                onMouseEnter={() => setHighlightedIndex(index)}
                                className={`w-full text-left px-3 py-2 text-sm ${
                                    index === highlightedIndex ? 'bg-blue-50 text-blue-700' : 'text-gray-700'
                                } ${option.value === value ? 'font-medium' : ''}`}
                            >
                                {option.label}
                            </button>
                        ))}
                        {filteredOptions.length === 0 && (
                            <div className="px-3 py-2 text-sm text-gray-400">No matches</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default SearchableDropdown;
