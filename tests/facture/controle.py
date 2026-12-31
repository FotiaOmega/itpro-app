# Relit les factures de « exemples.mjs » avec un outil qui n'est pas le nôtre : la bibliothèque « factur-x », qui porte les règles
# européennes (EN 16931) et françaises (France CTC, FNFE-MPE). Installation : pip install factur-x saxonche
# Les règles se lancent ici, une par une : la fonction de la bibliothèque demande un serveur, et ne dit rien quand il manque.
import glob, os, re, sys
from lxml import etree
import facturx
from saxonche import PySaxonProcessor

folder = sys.argv[1]
home = os.path.join(os.path.dirname(facturx.__file__), 'xsd_and_schematron')
sheets = {'règle européenne': 'facturx-en16931/FACTUR-X_EN16931.xslt', 'règle française': 'cii-schematron-fr-ctc/BR-FR-Flux2-Schematron-CII.xslt'}
svrl = '{http://purl.oclc.org/dsdl/svrl}'
# Des fautes connues : si l'une passe, c'est le contrôle qui ne marche pas, et rien de ce qu'il dit ne vaut.
traps = {'total faux': (r'<ram:GrandTotalAmount>[^<]*', '<ram:GrandTotalAmount>1.00', 'règle européenne'), 'unité inconnue': (r'unitCode="[A-Z0-9]+"', 'unitCode="XXXX"', 'règle européenne'),
         'mention absente': (r'<ram:SubjectCode>PMT<', '<ram:SubjectCode>AAI<', 'règle française'), 'balise de trop': (r'<ram:InvoiceCurrencyCode>', '<ram:Rien>1</ram:Rien><ram:InvoiceCurrencyCode>', 'forme')}
bad = 0
with PySaxonProcessor(license=False) as saxon:
    rules = {name: saxon.new_xslt30_processor().compile_stylesheet(stylesheet_file=os.path.join(home, path)) for name, path in sheets.items()}

    def faults(xml):
        found = []
        try:
            facturx.xml_check_xsd(xml.encode('utf-8'), flavor='factur-x', level='en16931')
        except Exception as error:
            found.append('forme : ' + str(error)[:600])
        for name, sheet in rules.items():
            tree = etree.fromstring(sheet.transform_to_string(xdm_node=saxon.parse_xml(xml_text=xml)).encode('utf-8'))
            if not tree.findall('.//' + svrl + 'fired-rule'):
                found.append(name + ' : aucune règle ne s’est lancée')
            for fault in tree.iter(svrl + 'failed-assert'):
                found.append(name + ' : ' + re.sub(r'\s+', ' ', ''.join(fault.itertext())).strip()[:300])
        return found

    paths = sorted(glob.glob(os.path.join(folder, '*.pdf')))
    sample = open(paths[0][:-4] + '.xml', encoding='utf-8').read()
    for name, (old, new, by) in traps.items():
        broken = re.sub(old, new, sample, count=1)
        if broken == sample or not any(f.startswith(by) for f in faults(broken)):
            bad += 1
            print('RATÉ   le contrôle ne voit pas : ' + name)
    for path in paths:
        name = os.path.basename(path)[:-4]
        found = []
        _, inside = facturx.get_facturx_xml_from_pdf(open(path, 'rb').read(), check_xsd=False, check_schematron=False)
        if inside != open(path[:-4] + '.xml', 'rb').read():
            found.append('le fichier joint au PDF diffère')
        found += faults(inside.decode('utf-8'))
        print(('ok     ' if not found else 'RATÉ   ') + name)
        for fault in found:
            bad += 1
            print('       ' + fault)
sys.exit(1 if bad else 0)
