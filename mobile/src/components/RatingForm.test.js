import {fireEvent,render,screen} from '@testing-library/react-native';
import RatingForm from './RatingForm';
import {createHistoryService} from '../services/historyService';
jest.mock('@react-navigation/native',()=>({useFocusEffect:fn=>require('react').useEffect(fn,[fn])}));
jest.mock('../services/historyService',()=>({createHistoryService:jest.fn()}));
test('requires stars, submits selected rating and shows saved result without a second submit',async()=>{
  let rating={biker_name:'Test Biker',score:null};const rate=jest.fn(async(id,score,feedback)=>{rating={biker_name:'Test Biker',score,feedback};return 'rating';});createHistoryService.mockReturnValue({rating:async()=>rating,rate});
  await render(<RatingForm rideId="ride" />);await fireEvent.press(await screen.findByRole('button',{name:'Submit Rating'}));expect(await screen.findByText('Choose a star rating from 1 to 5.')).toBeVisible();expect(rate).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('radio',{name:'4 stars'}));await fireEvent.changeText(screen.getByLabelText('Comment (optional)'),'Good ride');await fireEvent.press(screen.getByRole('button',{name:'Submit Rating'}));
  expect(rate).toHaveBeenCalledWith('ride',4,'Good ride');expect(await screen.findByText('Your rating: 4/5')).toBeVisible();expect(screen.queryByRole('button',{name:'Submit Rating'})).toBeNull();
});
test('rating lookup errors prevent submission and allow refresh',async()=>{
  createHistoryService.mockReturnValue({rating:async()=>{throw new Error('Refresh before submitting.');}});await render(<RatingForm rideId="ride" />);expect(await screen.findByText('Refresh before submitting.')).toBeVisible();expect(screen.queryByRole('button',{name:'Submit Rating'})).toBeNull();expect(screen.getByRole('button',{name:'Refresh rating'})).toBeEnabled();
});
