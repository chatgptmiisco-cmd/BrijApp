import re
from bs4 import BeautifulSoup
def txt(f):
    s=BeautifulSoup(open(f,encoding='utf-8',errors='ignore'),'lxml')
    for t in s(['script','style','noscript']): t.decompose()
    return s, re.sub(r'\n\s*\n+','\n',s.get_text('\n'))
