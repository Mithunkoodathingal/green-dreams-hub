import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {OpsProvider,useOps} from '@/components/ops-context';
import {loadStore,type StoreData} from '@/lib/demo-store';

vi.mock('@/lib/demo-store',()=>({loadStore:vi.fn()}));
afterEach(()=>{cleanup();vi.resetAllMocks();});
function Probe(){const {data,raw,loadError,refresh}=useOps();return <><output data-testid="records">{data&&raw?'available':'unavailable'}</output><output>{loadError}</output><button onClick={()=>refresh()}>Refresh test data</button></>;}
describe('Workspace refresh failures',()=>{
 it('removes previously loaded data when the server denies a refresh',async()=>{
  const data:StoreData={customers:[],collections:[],payments:[],panchayathUsers:[],masters:{categories:[],brands:[],panchayaths:[],wards:[],routes:[],agents:[],rates:[]},audit:[],settings:{cgst:0,sgst:0,rate:0,distance:0}};
  vi.mocked(loadStore).mockResolvedValueOnce(data).mockRejectedValueOnce(new Error('Access denied'));
  render(<OpsProvider session={{id:'test-user',name:'Test user',role:'Super Admin',expiresAt:1893456000000}}><Probe/></OpsProvider>);
  await waitFor(()=>expect(screen.getByTestId('records')).toHaveTextContent('available'));
  fireEvent.click(screen.getByRole('button',{name:'Refresh test data'}));
  await waitFor(()=>expect(screen.getByText('Access denied')).toBeInTheDocument());
  expect(screen.getByTestId('records').textContent).toBe('unavailable');
 });
});