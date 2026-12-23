import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'engine'))
from smartscan import parse_qr_payload,parse_printed_meta,trip_candidates,process_page,summarize

class V3Test(unittest.TestCase):
    def test_malformed_qr(self):
        raw='{"vkntckn":"1234567890","avkntckn":"0987654321","\n"senaryo":"TEMELIRSALIYE","no":"PC52026000000001","ettn":"12345678-1234-1234-1234-123456789012","sevktarihi":"2026-12-10","plaka":"06ABC123"}'
        q=parse_qr_payload(raw)
        self.assertEqual(q['vkntckn'],'1234567890')
        self.assertEqual(q['no'],'PC52026000000001')
        self.assertEqual(q['_recovered'],'1')
    def test_ambiguous_malformed(self):
        raw='{"vkntckn":"1234567890","vkntckn":"9999999999","\n"no":"PC52026000000001","tarih":"2026-12-10"}'
        self.assertEqual(parse_qr_payload(raw),{})
    def test_label(self):
        self.assertEqual(trip_candidates('Sefer No: 17203228\nPlaka/Sefer: 06FPZ770\nERP Transfer No: 12345678'),{'17203228'})
        self.assertEqual(trip_candidates('Plaka/Sefer: 17203228\nERP Transfer No: 12345678'),set())
    def test_reka_style(self):
        res=parse_printed_meta('Irsaliye No: MML2026000011651\nIrsaliye Tarihi: 11-12-2026')
        self.assertEqual(res['invoice'],'MML2026000011651')
        self.assertEqual(res['date'],'2026-12-11')
        self.assertEqual(res['date_from'],'irsaliye')
if __name__=='__main__':unittest.main()
