import os
import glob

def fix_colors():
    for filepath in glob.glob('**/*.tsx', recursive=True) + glob.glob('**/*.css', recursive=True):
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
            
        new_content = content.replace('bg-gray-50', 'bg-white').replace('hover:bg-gray-50', 'hover:bg-gray-100')
        
        if new_content != content:
            with open(filepath, 'w', encoding='utf-8') as f:
                f.write(new_content)
            print(f'Fixed {filepath}')
            
fix_colors()
