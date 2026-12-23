import sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'engine'))
from smartscan import summarize

def p(i, **kwargs):
    return dict(page=i,vkn='1',customer='DILEXA',rule='transport',source='QR',invoice=str(i),ettn=str(i),transport='0000021961',plate='',date='',time='',notes=[], **{}) | kwargs

class GroupTest(unittest.TestCase):
    def test_same_transport_and_duplicate(self):
        result=summarize([p(1),p(2),p(3,invoice='2',ettn='')])
        self.assertEqual(result['confirmed_trips'],1)
        self.assertEqual(result['duplicates'],1)
        self.assertEqual(result['unique_documents'],2)
    def test_distinct_transport(self):
        result=summarize([p(1),p(2,transport='0000021962')])
        self.assertEqual(result['confirmed_trips'],2)
    def test_plate_suggestion_and_unknown(self):
        result=summarize([p(1,rule='plate_date',plate='06AAA00',date='2026-12-10'),p(2,rule='unknown')])
        self.assertEqual(result['suggested_trips'],1)
        self.assertEqual(result['confirmed_trips'],0)
        self.assertEqual(result['review_pages'],[2])
    def test_duplicate_ocr_conflict_with_independent_evidence(self):
        context=dict(date='2026-12-04',time='20:31:36')
        rows=[p(1,**context),p(2,**context),p(3,transport='0000621961',**context),p(4,invoice='3',ettn='3',**context)]
        result=summarize(rows)
        self.assertEqual(result['confirmed_trips'],1)
        self.assertEqual(result['duplicates'],1)
        self.assertEqual(result['corrections'][0]['before'],'0000621961')
        self.assertEqual(result['corrections'][0]['after'],'0000021961')
    def test_duplicate_conflict_without_evidence_stays_review(self):
        result=summarize([p(1,transport='0000621961'),p(2,invoice='1',ettn='1')])
        self.assertEqual(result['confirmed_trips'],0)
        self.assertEqual(result['review_pages'],[1])
    def test_no_auto_merge_distinct_documents(self):
        ctx=dict(date='2026-12-04',time='20:31:36')
        result=summarize([p(1,**ctx),p(2,transport='0000621961',**ctx)])
        self.assertEqual(result['confirmed_trips'],2)
if __name__=='__main__':unittest.main()
