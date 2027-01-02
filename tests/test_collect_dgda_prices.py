import importlib.util, pathlib, unittest
p=pathlib.Path(__file__).resolve().parents[1]/'tools/collect_dgda_prices.py'
s=importlib.util.spec_from_file_location('collector',p); c=importlib.util.module_from_spec(s);s.loader.exec_module(c)
M={'dar':'123-0012-001','manufacturer':'Example Pharma Ltd.','brand':'Sample','generic':'Paracetamol','strength':'500 mg','form':'Tablet'}
URL=c.BASE+'?Medicine_Price_Detail/Example+Pharma+PLC./Sample/Paracetamol/123'
def sample(rows,brand='Sample'):
    labels=[('Company Name','Example+Pharma+PLC.'),('Brand Name',brand),('Generic Name','Paracetamol'),('Strength','500 mg'),('DOSES FORM','Tablet')]
    return ''.join(f'<div class="col-sm-4"><b>{k}:</b>{v}</div>' for k,v in labels)+'<table id="medicinePriceDetailTable"><tr><th>SL</th><th>Pack Size</th><th>Unit Price</th></tr>'+''.join('<tr>'+''.join(f'<td>{x}</td>' for x in r)+'</tr>' for r in rows)+'</table>'
class Collector(unittest.TestCase):
    def test_prices(self):
        p=c.detail_prices(sample([('1','10 in Blister Pack','3.01 TK'),('2','20 in Blister Pack','4 TK')]),M,URL)
        self.assertEqual([x['unitPricePoisha'] for x in p['packPrices']],[301,400]);self.assertEqual(p['sourceManufacturer'],'Example Pharma PLC.')
    def test_conflict_and_zero(self):
        self.assertIsNone(c.detail_prices(sample([('1','10 in Blister Pack','2 TK'),('2','10 in Blister Pack','3 TK'),('3','20 in Blister Pack','0 TK')]),M,URL))
    def test_bad_identity(self):
        with self.assertRaisesRegex(ValueError,'identity mismatch'): c.detail_prices(sample([('1','10 in Blister Pack','3 TK')],brand='Other'),M,URL)
    def test_list_match_and_link(self):
        row=[1,'Example Pharma PLC.','Sample','Paracetamol 500 mg','Tablet',M['dar'],f'<a href="{URL}">Click here</a>']
        self.assertTrue(c.match_row(row,M));self.assertEqual(c.price_link(row[-1]),URL)
        row[3]='Paracetamol 650 mg';self.assertFalse(c.match_row(row,M))
        with self.assertRaises(ValueError): c.price_link('<a href="http://other.example/">x</a>')
if __name__=='__main__': unittest.main()
