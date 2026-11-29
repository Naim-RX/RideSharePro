import {act,fireEvent,render,screen} from '@testing-library/react-native';
import CustomerBidsScreen from './CustomerBidsScreen';
import {createBidService,subscribeBids} from '../../services/bidService';
import {createAssignmentService} from '../../services/assignmentService';
jest.mock('../../services/assignmentService',()=>({createAssignmentService:jest.fn()}));
jest.mock('../../context/AuthContext',()=>({useAuth:()=>({session:{user:{id:'customer'}}})}));
jest.mock('@react-navigation/native',()=>({useFocusEffect:fn=>require('react').useEffect(fn,[fn])}));
jest.mock('../../services/bidService',()=>({...jest.requireActual('../../services/bidService'),createBidService:jest.fn(),subscribeBids:jest.fn()}));
test('empty comparison receives a realtime bid with name/rating/fare and cleans up',async()=>{
  const service={ride:jest.fn().mockResolvedValue({id:'ride',status:'open',pickup_label:'Gate',destination_label:'Library',expected_fare:180}),incoming:jest.fn().mockResolvedValue([])};
  createBidService.mockReturnValue(service);let refresh;const stop=jest.fn();subscribeBids.mockImplementation((uid,id,fn)=>{refresh=fn;return stop;});
  const view=await render(<CustomerBidsScreen route={{params:{rideId:'ride'}}} navigation={{goBack:jest.fn()}} />);
  expect(await screen.findByText('No bids yet')).toBeVisible();
  service.incoming.mockResolvedValue([{id:'bid',biker_name:'Test Biker',amount:150,status:'pending',rating_count:0}]);
  await act(async()=>{refresh();});expect(await screen.findByText('Test Biker')).toBeVisible();expect(screen.getByText('Rating: Not yet rated')).toBeVisible();expect(screen.getByText('BDT 150.00')).toBeVisible();
  expect(screen.getByRole('button',{name:'Select biker'})).toBeVisible();await view.unmount();expect(stop).toHaveBeenCalled();
});

test('selection requires confirmation, cancellation makes no request, and confirmation preserves the displayed fare',async()=>{
  const bid={id:'bid',biker_name:'Test Biker',amount:150,status:'pending',rating_count:0};
  createBidService.mockReturnValue({ride:async()=>({id:'ride',status:'open',pickup_label:'Gate',destination_label:'Library',expected_fare:180}),incoming:async()=>[bid]});
  subscribeBids.mockImplementation(()=>()=>{});const select=jest.fn().mockResolvedValue('ride');createAssignmentService.mockReturnValue({select});const replace=jest.fn();
  await render(<CustomerBidsScreen route={{params:{rideId:'ride'}}} navigation={{goBack:jest.fn(),replace}} />);
  await fireEvent.press(await screen.findByRole('button',{name:'Select biker'}));
  expect(screen.getByText('Test Biker will be assigned at BDT 150.00.')).toBeVisible();
  await fireEvent.press(screen.getByRole('button',{name:'Cancel'}));expect(select).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button',{name:'Select biker'}));await fireEvent.press(screen.getByRole('button',{name:'Confirm assignment'}));
  expect(select).toHaveBeenCalledTimes(1);expect(select).toHaveBeenCalledWith('ride',bid);expect(replace).toHaveBeenCalledWith('Assignment',{rideId:'ride'});
});

test('pending assignment disables repeat confirmation and reports retry errors',async()=>{
  createBidService.mockReturnValue({ride:async()=>({id:'ride',status:'open',pickup_label:'Gate',destination_label:'Library',expected_fare:180}),incoming:async()=>[{id:'bid',biker_name:'Biker',amount:150,status:'pending'}]});
  subscribeBids.mockImplementation(()=>()=>{});let reject;const select=jest.fn(()=>new Promise((resolve,fail)=>{reject=fail;}));createAssignmentService.mockReturnValue({select});
  await render(<CustomerBidsScreen route={{params:{rideId:'ride'}}} navigation={{goBack:jest.fn(),replace:jest.fn()}} />);
  await fireEvent.press(await screen.findByRole('button',{name:'Select biker'}));await fireEvent.press(screen.getByRole('button',{name:'Confirm assignment'}));
  expect(screen.getByRole('button',{name:'Confirm assignment'})).toBeDisabled();expect(screen.getByRole('button',{name:'Cancel'})).toBeDisabled();
  await fireEvent.press(screen.getByRole('button',{name:'Confirm assignment'}));expect(select).toHaveBeenCalledTimes(1);
  await act(async()=>{reject(new Error('Retry the same selection.'));});expect(screen.getByText(/Retry the same selection/)).toBeVisible();expect(screen.getByRole('button',{name:'Confirm assignment'})).toBeEnabled();
});
test('loading does not show an empty state and failed pagination removes an invalid load-more action',async()=>{
  let resolveFirst;
  const rows=Array.from({length:20},(_,index)=>({id:`bid-${index}`,amount:index+1,status:'pending',biker_name:`Biker ${index}`,rating_count:0}));
  const service={ride:jest.fn().mockResolvedValue({id:'ride',status:'open',pickup_label:'Gate',destination_label:'Library',expected_fare:180}),incoming:jest.fn().mockImplementationOnce(()=>new Promise(resolve=>{resolveFirst=resolve;})).mockRejectedValueOnce(new Error('Network unavailable'))};
  createBidService.mockReturnValue(service);subscribeBids.mockImplementation(()=>()=>{});
  await render(<CustomerBidsScreen route={{params:{rideId:'ride'}}} navigation={{goBack:jest.fn()}} />);
  expect(screen.getByText('Loading bids…')).toBeVisible();expect(screen.queryByText('No bids yet')).toBeNull();
  await act(async()=>{resolveFirst(rows);});
  await fireEvent.press(screen.getByRole('button',{name:'Load more bids'}));
  expect(await screen.findByText('Network unavailable')).toBeVisible();
  expect(screen.queryByRole('button',{name:'Load more bids'})).toBeNull();
});
