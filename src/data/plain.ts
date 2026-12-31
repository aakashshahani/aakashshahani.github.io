/** The measurements that only an engineer in that field would follow, said for everybody else. */
export const PLAIN: Record<string, string> = {
  'MCC (published CLAPE-SMB: 0.699)': 'match with the real places (MCC, 1 is perfect); the published method has 0.699',
  'test AUPRC': 'area under the precision-recall curve on the test set (AUPRC, 1 is perfect)',
  'of the benchmark test set overlaps training': 'of the published test set is too close to its training set; I found this and measured again without it',
  'legal, usable decisions by the tool-calling agent': 'moves by the tool-using AI were legal and usable',
  'tests in CI': 'tests, run on every change',
  'data scanned by a one-day query': 'data read by a one-day query, once partitioned by day',
  'splats rendered in the browser': 'points of light drawn in the browser',
  'ITCH messages replayed': 'real Nasdaq messages replayed',
  'peak error in Idalia (no surge: 1.21 m)': 'off the measured peak in Hurricane Idalia',
  'scenes above the paper on PSNR and SSIM': 'scenes beat the original paper on two image-quality scores',
  'nDCG@5 on a 25-query test': 'out of 1 for search quality, on a small 25-query test',
  'tests, on a real pgvector database': 'tests, run on a real database',
}
