import {act,fireEvent,render,screen} from '@testing-library/react-native';
import {beforeEach} from '@jest/globals';
import AssignmentScreen from './AssignmentScreen';
import {createLifecycleService} from '../../services/lifecycleService';
import {subscribeBids} from '../../services/bidService';
let mockRole='customer';
jest.mock('../../context/AuthContext',()=>({useAuth:()=>({session:{user:{id:'user'}},profile:{role:mockRole}})}));
jest.mock('@react-navigation/native',()=>({useFocusEffect:fn=>require('react').useEffect(fn,[fn])}));
jest.mock('../../services/lifecycleService',()=>({...jest.requireActual('../../services/lifecycleService'),createLifecycleService:jest.fn()}));
jest.mock('../../services/bidService',()=>({subscribeBids:jest.fn()}));
jest.mock('../../services/assignmentService',()=>({createAssignmentService:jest.fn(()=>({active:async()=>null}))}));
const record={id:'ride',status:'assigned',customer_name:'Customer',biker_name:'Biker',agreed_fare:150,pickup_label:'Gate',destination_label:'Library'};
beforeEach(()=>{mockRole='customer';subscribeBids.mockImplementation(()=>()=>{});});
test('customer cancellation requires confirmation, shows success and removes terminal actions',async()=>{
  let value={...record};const transition=jest.fn(async(id,status)=>{value={...value,status};return id;});createLifecycleService.mockReturnValue({get:async()=>value,transition});
  await render(<AssignmentScreen route={{params:{rideId:'ride'}}} navigation={{goBack:jest.fn()}} />);
  await fireEvent.press(await screen.findByRole('button',{name:'Cancel ride'}));await fireEvent.press(screen.getByRole('button',{name:'Cancel'}));expect(transition).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button',{name:'Cancel ride'}));await fireEvent.press(screen.getByRole('button',{name:'Confirm'}));
  expect(await screen.findByText('Ride cancelled.')).toBeVisible();expect(screen.getByText('Cancelled')).toBeVisible();expect(screen.queryByRole('button',{name:'Cancel ride'})).toBeNull();
});
test('biker starts and completes a ride and cleans up its Realtime subscription',async()=>{
  mockRole='biker';let value={...record};const stop=jest.fn();subscribeBids.mockReturnValue(stop);
  const transition=jest.fn(async(id,status)=>{value={...value,status};return id;});createLifecycleService.mockReturnValue({get:async()=>value,transition});
  const view=await render(<AssignmentScreen route={{params:{rideId:'ride'}}} navigation={{goBack:jest.fn()}} />);
  await fireEvent.press(await screen.findByRole('button',{name:'Start ride'}));await fireEvent.press(screen.getByRole('button',{name:'Confirm'}));expect(await screen.findByText('Ride started.')).toBeVisible();
  await fireEvent.press(screen.getByRole('button',{name:'Complete ride'}));await fireEvent.press(screen.getByRole('button',{name:'Confirm'}));expect(await screen.findByText('Ride completed.')).toBeVisible();expect(screen.getByText('Completed')).toBeVisible();
  expect(transition.mock.calls).toEqual([['ride','in_progress'],['ride','completed']]);await view.unmount();expect(stop).toHaveBeenCalled();
});
test('customer receives started status through Realtime and cannot cancel',async()=>{
  let value={...record};let refresh;subscribeBids.mockImplementation((uid,id,fn)=>{refresh=fn;return()=>{};});createLifecycleService.mockReturnValue({get:async()=>value});
  await render(<AssignmentScreen route={{params:{rideId:'ride'}}} navigation={{goBack:jest.fn()}} />);await screen.findByRole('button',{name:'Cancel ride'});
  value={...value,status:'in_progress'};await act(async()=>{refresh();});expect(await screen.findByText('In progress')).toBeVisible();expect(screen.queryByRole('button',{name:'Cancel ride'})).toBeNull();
});
test('transition error stays visible and permits retry without leaking database errors',async()=>{
  createLifecycleService.mockReturnValue({get:async()=>record,transition:async()=>{throw new Error('Check your connection and retry the same action.');}});
  await render(<AssignmentScreen route={{params:{rideId:'ride'}}} navigation={{goBack:jest.fn()}} />);await fireEvent.press(await screen.findByRole('button',{name:'Cancel ride'}));await fireEvent.press(screen.getByRole('button',{name:'Confirm'}));expect(await screen.findByText(/Check your connection/)).toBeVisible();expect(screen.getByRole('button',{name:'Confirm'})).toBeEnabled();
});
