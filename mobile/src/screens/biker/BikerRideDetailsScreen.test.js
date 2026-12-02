import {fireEvent,render,screen,waitFor} from '@testing-library/react-native';
import BikerRideDetailsScreen from './BikerRideDetailsScreen';
import {createBikerService} from '../../services/bikerService';
import {createAssignmentService} from '../../services/assignmentService';
jest.mock('../../services/assignmentService',()=>({createAssignmentService:jest.fn()}));
jest.mock('../../context/AuthContext',()=>({useAuth:()=>({session:{user:{id:'biker'}}})}));
jest.mock('@react-navigation/native',()=>({useFocusEffect:callback=>require('react').useEffect(callback,[callback])}));
jest.mock('../../services/bikerService',()=>({...jest.requireActual('../../services/bikerService'),createBikerService:jest.fn(),subscribeBiker:()=>()=>{}}));
test('validates proposed fare beside the field and submits a bid without assignment',async()=>{
  const detail=jest.fn().mockResolvedValue({id:'ride',pickup_label:'Gate',destination_label:'Library',expected_fare:180,status:'open'});
  const bid=jest.fn().mockResolvedValue('bid');createBikerService.mockReturnValue({detail,bid});
  await render(<BikerRideDetailsScreen route={{params:{rideId:'ride'}}} navigation={{goBack:jest.fn()}} />);
  await screen.findByText('Gate');
  await fireEvent.changeText(screen.getByLabelText('Proposed fare (BDT)'),'0');
  await fireEvent.press(screen.getByRole('button',{name:'Submit Offer'}));
  expect(screen.getByText('Enter a positive BDT fare with at most two decimal places.')).toBeVisible();expect(bid).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText('Proposed fare (BDT)'),'170');
  await fireEvent.press(screen.getByRole('button',{name:'Submit Offer'}));
  expect(bid).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button',{name:'Cancel'}));
  expect(bid).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button',{name:'Submit Offer'}));
  await fireEvent.press(screen.getByRole('button',{name:'Confirm bid'}));
  expect(bid).toHaveBeenCalledWith('ride','170');expect(await screen.findByText('Bid submitted. Your fare offer is pending.')).toBeVisible();
});

test('an accepted ride opens the assignment when open-request access ends',async()=>{
  createBikerService.mockReturnValue({detail:async()=>{throw new Error('No longer available');}});createAssignmentService.mockReturnValue({active:async()=>({id:'ride'})});const replace=jest.fn();
  await render(<BikerRideDetailsScreen route={{params:{rideId:'ride'}}} navigation={{goBack:jest.fn(),replace}} />);
  await waitFor(()=>expect(replace).toHaveBeenCalledWith('Assignment',{rideId:'ride'}));
});
